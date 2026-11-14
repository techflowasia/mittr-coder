import * as assert from 'assert';
import { ToolRegistry, createReadTools, type Tool } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PanelState } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';

const FILE_TEXT = 'export const answer = 42; // FILE BODY THE UI MUST NOT SHOW';

function rig(replies: FakeStep[] | FakeStep[][], extra: Partial<ControllerDeps> = {}, settings: Record<string, string | number> = {}) {
	const panel = new FakePanel();
	const files = new FakeFileSystem({ files: { 'src/app.ts': FILE_TEXT, '.env': 'API_KEY=hunter2' } });
	const providers: FakeProvider[] = [];
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'anthropic', model: 'm1', ...settings }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(files)),
		systemPrompt: TOOL_SYSTEM_PROMPT,
		resolveProvider: async (): Promise<ResolvedProvider> => {
			const fake = new FakeProvider(replies);
			providers.push(fake);
			return { ok: true, provider: fake, apiKey: 'sk-ant-1' };
		},
		...extra,
	});
	return { controller, panel, files, providers };
}

const describe = (state: PanelState) =>
	state.transcript.map((i) => {
		switch (i.kind) {
			case 'message':
				return `${i.message.role}:${i.message.content}`;
			case 'tool':
				return `tool:${i.summary}:${i.state}`;
			default:
				return i.kind;
		}
	});

const settle = () => new Promise((r) => setTimeout(r, 20));

/** A tool that stays running until the test lets it finish or the turn is cancelled. */
function blockingTool(): { tool: Tool; release: () => void } {
	let release!: () => void;
	const gate = new Promise<void>((r) => (release = r));
	const tool: Tool = {
		name: 'slow_read',
		description: 'Reads slowly',
		inputSchema: { type: 'object' },
		risk: 'read',
		prepare: () => ({
			ok: true,
			invocation: {
				summary: 'Read slowly',
				run: ({ signal }) =>
					new Promise((resolve) => {
						signal.addEventListener('abort', () => resolve({ ok: false, text: 'interrupted' }), { once: true });
						void gate.then(() => resolve({ ok: true, text: FILE_TEXT }));
					}),
			},
		}),
	};
	return { tool, release };
}

suite('ChatController tool activity', () => {
	test('a card runs and then is done, between the assistant messages', async () => {
		const { controller, panel } = rig([[{ text: 'Let me look' }, { toolCall: { name: 'read_file', input: { path: 'src/app.ts' } } }], [{ text: 'Done' }]]);
		await controller.handle({ type: 'send', text: 'What does it do?' });
		assert.deepStrictEqual(describe(panel.last()), ['user:What does it do?', 'assistant:Let me look', 'tool:Read src/app.ts:done', 'assistant:Done']);
	});

	test('the card is running while the tool runs, and a snapshot taken then still has it', async () => {
		const { tool, release } = blockingTool();
		const { controller, panel } = rig([[{ toolCall: { name: 'slow_read' } }], [{ text: 'Back' }]], { tools: new ToolRegistry([tool]) });
		const running = controller.handle({ type: 'send', text: 'Go' });
		await settle();
		await controller.handle({ type: 'ready' }); // the tab is shown again mid-turn
		assert.deepStrictEqual(describe(panel.last()), ['user:Go', 'tool:Read slowly:running']);
		assert.strictEqual(panel.last().running, true);
		release();
		await running;
		assert.deepStrictEqual(describe(panel.last()), ['user:Go', 'tool:Read slowly:done', 'assistant:Back']);
	});

	test('a failed tool shows the failed state with the reason', async () => {
		const { controller, panel } = rig([[{ toolCall: { name: 'read_file', input: { path: 'nope.ts' } } }], [{ text: 'Not there.' }]]);
		await controller.handle({ type: 'send', text: 'Read nope' });
		const card = panel.last().transcript.find((i) => i.kind === 'tool');
		assert.ok(card && card.kind === 'tool');
		assert.deepStrictEqual([card.state, card.detail], ['failed', 'Not found: nope.ts']);
	});

	test('a secret file is refused: the card says so, and neither the UI nor the file system saw the text', async () => {
		const { controller, panel, files } = rig([[{ toolCall: { name: 'read_file', input: { path: '.env' } } }], [{ text: 'I cannot read that.' }]]);
		await controller.handle({ type: 'send', text: 'Show .env' });
		const card = panel.last().transcript.find((i) => i.kind === 'tool');
		assert.ok(card && card.kind === 'tool');
		assert.strictEqual(card.state, 'refused');
		assert.match(card.detail ?? '', /excluded because it may contain secrets/);
		assert.ok(!JSON.stringify(panel.messages).includes('hunter2'));
		assert.deepStrictEqual(files.calls.filter((c) => c.method === 'read'), []);
	});

	test('what a tool returned is never sent to the UI, not on the card and not in any event', async () => {
		const { controller, panel } = rig([[{ toolCall: { name: 'read_file', input: { path: 'src/app.ts' } } }], [{ text: 'It exports answer.' }]]);
		await controller.handle({ type: 'send', text: 'Read it' });
		assert.ok(!JSON.stringify(panel.messages).includes('FILE BODY'));
		const results = panel.messages.flatMap((m) => (m.type === 'event' && m.event.type === 'tool_result' ? [m.event.result] : []));
		assert.deepStrictEqual(results.map((r) => [r.ok, r.output]), [[true, '']]);
	});

	test('a failure reason does reach the UI, because the card shows it', async () => {
		const { controller, panel } = rig([[{ toolCall: { name: 'read_file', input: { path: 'nope.ts' } } }], [{ text: 'ok' }]]);
		await controller.handle({ type: 'send', text: 'Read' });
		const results = panel.messages.flatMap((m) => (m.type === 'event' && m.event.type === 'tool_result' ? [m.event.result] : []));
		assert.deepStrictEqual(results.map((r) => [r.ok, r.output]), [[false, 'Not found: nope.ts']]);
	});

	test('Stop during tool use cancels the card, ends with no error, and leaves the tab ready', async () => {
		const { tool } = blockingTool();
		const { controller, panel } = rig([[{ toolCall: { name: 'slow_read' } }], [{ text: 'never' }]], { tools: new ToolRegistry([tool]) });
		const running = controller.handle({ type: 'send', text: 'Go' });
		await settle();
		await controller.handle({ type: 'stop' });
		await running;
		const state = panel.last();
		assert.deepStrictEqual(describe(state), ['user:Go', 'tool:Read slowly:cancelled']);
		assert.ok(!state.transcript.some((i) => i.kind === 'error'));
		assert.strictEqual(state.running, false);
		assert.strictEqual(controller.isRunning, false);
	});

	test('Stop works even when the tool ignores the cancel and never finishes', async () => {
		const stuck: Tool = {
			name: 'stuck_read',
			description: 'Never returns',
			inputSchema: { type: 'object' },
			risk: 'read',
			prepare: () => ({ ok: true, invocation: { summary: 'Read a pipe', run: () => new Promise(() => undefined) } }),
		};
		const { controller, panel } = rig([[{ toolCall: { name: 'stuck_read' } }], [{ text: 'never' }]], { tools: new ToolRegistry([stuck]) });
		const running = controller.handle({ type: 'send', text: 'Go' });
		await settle();
		await controller.handle({ type: 'ready' }); // a snapshot shows the card as it is right now
		assert.deepStrictEqual(describe(panel.last()), ['user:Go', 'tool:Read a pipe:running']);
		await controller.handle({ type: 'stop' });
		await Promise.race([running, new Promise((_, reject) => setTimeout(() => reject(new Error('the turn is still hanging after Stop')), 1000))]);
		assert.deepStrictEqual(describe(panel.last()), ['user:Go', 'tool:Read a pipe:cancelled']);
		assert.strictEqual(controller.isRunning, false);
		assert.ok(!panel.last().transcript.some((i) => i.kind === 'error'));
	});

	test('a card never stays running once the turn is over', async () => {
		const { controller, panel } = rig([[{ toolCall: { name: 'list_files' } }], [{ error: new Error('provider down') }]]);
		await controller.handle({ type: 'send', text: 'List' });
		assert.ok(!describe(panel.last()).some((d) => d.endsWith(':running')));
	});

	test('reaching the step limit shows a neutral notice, not an error, and a later message continues', async () => {
		const { controller, panel, providers } = rig([{ toolCall: { name: 'list_files' } }], {}, { maxSteps: 2 });
		await controller.handle({ type: 'send', text: 'Loop' });
		const state = panel.last();
		assert.strictEqual(providers[0].requests.length, 2);
		assert.deepStrictEqual(state.transcript.map((i) => i.kind), ['message', 'tool', 'tool', 'notice']);
		assert.ok(!state.transcript.some((i) => i.kind === 'error'));
		const notice = state.transcript.find((i) => i.kind === 'notice');
		assert.ok(notice && notice.kind === 'notice');
		assert.match(notice.text, /stopped after 2 steps/);
		assert.match(notice.text, /Send a message to continue/);
		assert.strictEqual(state.running, false);

		await controller.handle({ type: 'send', text: 'Continue' });
		assert.strictEqual(providers.length, 2, 'a new turn started');
	});

	test('the step limit is the maxSteps setting, 25 when unset, and 25 when it is not a whole number of at least 1', async () => {
		const unset = rig([{ toolCall: { name: 'list_files' } }]);
		await unset.controller.handle({ type: 'send', text: 'a' });
		assert.strictEqual(unset.providers[0].requests.length, 25);

		for (const bad of [0, 2.5, -1]) {
			const r = rig([{ toolCall: { name: 'list_files' } }], {}, { maxSteps: bad });
			await r.controller.handle({ type: 'send', text: 'a' });
			assert.strictEqual(r.providers[0].requests.length, 25, String(bad));
		}
	});

	test('New chat clears the cards along with the conversation', async () => {
		const { controller, panel } = rig([[{ toolCall: { name: 'list_files' } }], [{ text: 'ok' }]]);
		await controller.handle({ type: 'send', text: 'List' });
		assert.ok(panel.last().transcript.some((i) => i.kind === 'tool'));
		await controller.handle({ type: 'new_chat' });
		assert.deepStrictEqual(panel.last().transcript, []);
	});

	test('the tools and the system prompt reach the provider; without tools nothing changes', async () => {
		const withTools = rig([{ text: 'hi' }]);
		await withTools.controller.handle({ type: 'send', text: 'Hi' });
		const request = withTools.providers[0].requests[0];
		assert.deepStrictEqual(request.tools?.map((t) => t.name), ['read_file', 'list_files', 'search_files']);
		assert.strictEqual(request.system, TOOL_SYSTEM_PROMPT);

		const plain = rig([{ text: 'hi' }], { tools: undefined, systemPrompt: undefined });
		await plain.controller.handle({ type: 'send', text: 'Hi' });
		assert.strictEqual('tools' in plain.providers[0].requests[0], false);
		assert.strictEqual(plain.providers[0].requests[0].system, undefined);
	});

	test('the history keeps tool calls and results, so the next message continues the work', async () => {
		const { controller, providers } = rig([[{ toolCall: { name: 'read_file', input: { path: 'src/app.ts' } } }], [{ text: 'It exports answer.' }]]);
		await controller.handle({ type: 'send', text: 'Read it' });
		await controller.handle({ type: 'send', text: 'And what is the value?' });
		assert.strictEqual(providers.length, 2);
		const roles = providers[1].requests[0].messages.map((m) => m.role);
		assert.deepStrictEqual(roles, ['user', 'assistant', 'tool', 'assistant', 'user']);
	});
});
