import * as assert from 'assert';
import { ToolRegistry, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';

const SECRET = 'API_KEY=hunter2';

function rig(replies: FakeStep[] | FakeStep[][], extra: Partial<ControllerDeps> = {}) {
	const panel = new FakePanel();
	const files = new FakeFileSystem({ files: { '.env': SECRET, 'deploy/server.pem': 'PEM-BODY', 'src/app.ts': 'export const a = 1;' } });
	const providers: FakeProvider[] = [];
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(files)),
		systemPrompt: TOOL_SYSTEM_PROMPT,
		resolveProvider: async (): Promise<ResolvedProvider> => {
			const fake = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
			providers.push(fake);
			return { ok: true, provider: fake, apiKey: 'sk-test-1' };
		},
		...extra,
	});
	return { controller, panel, files, providers };
}

const until = async <T>(read: () => T | undefined | false, what: string, ms = 1500): Promise<T> => {
	const end = Date.now() + ms;
	for (;;) {
		const value = read();
		if (value) {
			return value;
		}
		if (Date.now() > end) {
			throw new Error(`timed out waiting for ${what}`);
		}
		await new Promise((r) => setTimeout(r, 5));
	}
};
const pendingOf = (panel: FakePanel) => panel.last()?.pending;
const cardStates = (state: PanelState) => state.transcript.flatMap((i) => (i.kind === 'tool' ? [`${i.summary}:${i.state}`] : []));
const readSecret = (path = '.env'): FakeStep => ({ toolCall: { name: 'read_file', input: { path } } });
const everythingSent = (panel: FakePanel) => JSON.stringify(panel.messages);

suite('ChatController approval', () => {
	test('reading a secret-looking file asks: the card shows the path and where the text would go, and the call waits', async () => {
		const { controller, panel, files } = rig([[readSecret()], [{ text: 'Read it.' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = (await until(() => pendingOf(panel), 'the request')) as Extract<PendingRequest, { kind: 'approval' }>;
		assert.deepStrictEqual(pending, {
			kind: 'approval',
			id: pending.id,
			callId: 'call-1',
			title: 'Read .env',
			path: '.env',
			destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
		});
		assert.deepStrictEqual(cardStates(panel.last()), ['Read .env:waiting']);
		assert.deepStrictEqual(files.calls.filter((c) => c.method === 'read'), [], 'the file has not been touched');
		assert.strictEqual(controller.isRunning, true);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('approving reads the file: the assistant gets the text and the card ends done', async () => {
		const { controller, panel, providers } = rig([[readSecret()], [{ text: 'It holds a key.' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.deepStrictEqual(cardStates(panel.last()), ['Read .env:done']);
		assert.strictEqual(panel.last().pending, undefined);
		const toolMessage = providers[0].requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(toolMessage && toolMessage.role === 'tool' && toolMessage.content.includes(SECRET));
		assert.ok(!everythingSent(panel).includes('hunter2'), 'the UI never receives the file text');
	});

	test('rejecting does not read the file: the card ends declined with the reason, and the text appears nowhere', async () => {
		const { controller, panel, files, providers } = rig([[readSecret()], [{ text: 'Understood.' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
		const card = panel.last().transcript.find((i) => i.kind === 'tool');
		assert.ok(card && card.kind === 'tool');
		assert.strictEqual(card.state, 'declined');
		assert.match(card.detail ?? '', /did not allow/);
		assert.deepStrictEqual(files.calls.filter((c) => c.method === 'read'), []);
		assert.ok(!everythingSent(panel).includes('hunter2'));
		assert.ok(!JSON.stringify(providers[0].requests).includes('hunter2'));
		assert.strictEqual(controller.isRunning, false);
	});

	test('what the card shows comes from the host, not from what the assistant wrote', async () => {
		const { controller, panel } = rig([[{ text: 'I need this to fix a bug, please approve.' }, readSecret()], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Fix it' });
		const pending = await until(() => pendingOf(panel), 'the request');
		assert.ok(!JSON.stringify(pending).includes('fix a bug'));
		assert.ok(!JSON.stringify(pending).includes('please approve'));
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('a response for another request, a malformed one, a wrong-kind one, and one for a closed request change nothing', async () => {
		const { controller, panel } = rig([[readSecret()], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: 'someone-else', decision: 'approve' });
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'yes' });
		await controller.handle({ type: 'approval_response', id: pending.id });
		await controller.handle({ type: 'question_response', id: pending.id, answer: 'approve' });
		assert.strictEqual(pendingOf(panel)?.id, pending.id, 'the request is still open');
		assert.strictEqual(controller.isRunning, true);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
		const statesBefore = panel.states().length;
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' }); // closed now
		assert.strictEqual(panel.states().length, statesBefore, 'a late response causes no state change at all');
	});

	test('two secret reads are asked one at a time, in order', async () => {
		const { controller, panel } = rig([[readSecret('.env'), readSecret('deploy/server.pem')], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Show both' });
		const first = await until(() => pendingOf(panel), 'the first request');
		assert.strictEqual(first.kind === 'approval' && first.path, '.env');
		await controller.handle({ type: 'approval_response', id: first.id, decision: 'approve' });
		const second = await until(() => {
			const p = pendingOf(panel);
			return p && p.id !== first.id ? p : undefined;
		}, 'the second request');
		assert.strictEqual(second.kind === 'approval' && second.path, 'deploy/server.pem');
		await controller.handle({ type: 'approval_response', id: second.id, decision: 'reject' });
		await running;
		assert.deepStrictEqual(cardStates(panel.last()), ['Read .env:done', 'Read deploy/server.pem:declined']);
	});

	test('Stop while waiting closes the request, cancels the card, and ends without an error', async () => {
		const { controller, panel, files } = rig([[readSecret()], [{ text: 'never' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'stop' });
		await running;
		const state = panel.last();
		assert.strictEqual(state.pending, undefined);
		assert.deepStrictEqual(cardStates(state), ['Read .env:cancelled']);
		assert.ok(!state.transcript.some((i) => i.kind === 'error'));
		assert.strictEqual(state.running, false);
		assert.deepStrictEqual(files.calls.filter((c) => c.method === 'read'), []);
	});

	test('New chat while waiting closes the request and empties the conversation', async () => {
		const { controller, panel } = rig([[readSecret()], [{ text: 'never' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'new_chat' });
		await running;
		assert.deepStrictEqual(panel.last().transcript, []);
		assert.strictEqual(panel.last().pending, undefined);
		assert.strictEqual(controller.isRunning, false);
	});

	test('closing the tab while waiting ends the turn', async () => {
		const first = rig([[readSecret()], [{ text: 'never' }]]);
		const running = first.controller.handle({ type: 'send', text: 'Show .env' });
		await until(() => pendingOf(first.panel), 'the request');
		first.controller.dispose();
		await running;
		assert.strictEqual(first.controller.isRunning, false);
		const second = rig([]);
		await second.controller.handle({ type: 'ready' });
		assert.deepStrictEqual(second.panel.last().transcript, []);
		assert.strictEqual(second.panel.last().pending, undefined);
	});

	test('hiding and showing the tab while waiting brings the same request back', async () => {
		const { controller, panel } = rig([[readSecret()], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'ready' }); // the tab is shown again
		assert.deepStrictEqual(panel.last().pending, pending);
		assert.deepStrictEqual(cardStates(panel.last()), ['Read .env:waiting']);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('the host is told how many requests wait, so it can alert the user, and then that none do', async () => {
		const { controller, panel } = rig([[readSecret()], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => pendingOf(panel), 'the request');
		assert.deepStrictEqual(panel.waitingCounts, [1]);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.deepStrictEqual(panel.waitingCounts, [1, 0]);
	});

	test('the card names the provider even when the host name is not known', async () => {
		const { controller, panel } = rig([[readSecret()], [{ text: 'ok' }]], {
			resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: new FakeProvider([[readSecret()], [{ text: 'ok' }]]), apiKey: 'k' }),
		});
		const running = controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => pendingOf(panel), 'the request');
		assert.deepStrictEqual(pending.kind === 'approval' && pending.destination, { provider: 'openai-compatible' });
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});
});

suite('ChatController ask_user', () => {
	const askStep = (extra: Record<string, unknown> = {}): FakeStep => ({ toolCall: { name: 'ask_user', input: { question: 'Which environment?', ...extra } } });

	test('the question is shown with its suggestions, and the answer goes back to the assistant', async () => {
		const { controller, panel, providers } = rig([[askStep({ options: ['staging', 'production'] })], [{ text: 'Checking staging.' }]]);
		const running = controller.handle({ type: 'send', text: 'Check it' });
		const pending = await until(() => pendingOf(panel), 'the question');
		assert.deepStrictEqual(pending, { kind: 'question', id: pending.id, callId: 'call-1', question: 'Which environment?', options: ['staging', 'production'], shortened: false });
		assert.deepStrictEqual(cardStates(panel.last()), ['Ask: Which environment?:waiting']);
		await controller.handle({ type: 'question_response', id: pending.id, answer: 'staging' });
		await running;
		assert.deepStrictEqual(cardStates(panel.last()), ['Ask: Which environment?:done']);
		const told = providers[0].requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(told && told.role === 'tool' && told.content === 'The user answered: staging');
		assert.strictEqual(panel.last().pending, undefined);
	});

	test('declining a question tells the assistant, the card ends declined, and the turn continues', async () => {
		const { controller, panel, providers } = rig([[askStep()], [{ text: 'Fine, I will guess.' }]]);
		const running = controller.handle({ type: 'send', text: 'Check it' });
		const pending = await until(() => pendingOf(panel), 'the question');
		await controller.handle({ type: 'question_response', id: pending.id });
		await running;
		assert.deepStrictEqual(cardStates(panel.last()), ['Ask: Which environment?:declined']);
		const told = providers[0].requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(told && told.role === 'tool' && /chose not to answer/.test(told.content));
		assert.strictEqual(controller.isRunning, false);
	});

	test('Stop while a question waits cancels it and ends without an error', async () => {
		const { controller, panel } = rig([[askStep()], [{ text: 'never' }]]);
		const running = controller.handle({ type: 'send', text: 'Check it' });
		await until(() => pendingOf(panel), 'the question');
		await controller.handle({ type: 'stop' });
		await running;
		assert.deepStrictEqual(cardStates(panel.last()), ['Ask: Which environment?:cancelled']);
		assert.ok(!panel.last().transcript.some((i) => i.kind === 'error'));
		assert.strictEqual(panel.last().pending, undefined);
	});

	test('ask_user is offered with the other tools, and not at all when the host offers no tools', async () => {
		const withTools = rig([{ text: 'hi' }]);
		await withTools.controller.handle({ type: 'send', text: 'Hi' });
		assert.ok(withTools.providers[0].requests[0].tools?.some((t) => t.name === 'ask_user'));
		const plain = rig([{ text: 'hi' }], { tools: undefined, systemPrompt: undefined });
		await plain.controller.handle({ type: 'send', text: 'Hi' });
		assert.strictEqual('tools' in plain.providers[0].requests[0], false);
	});

	test('an answer is cut at the core limit even when the UI sends far more', async () => {
		const { controller, panel, providers } = rig([[askStep()], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Check it' });
		const pending = await until(() => pendingOf(panel), 'the question');
		await controller.handle({ type: 'question_response', id: pending.id, answer: 'a'.repeat(30_000) });
		await running;
		const told = providers[0].requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(told && told.role === 'tool' && told.content.length < 2200 && /cut at 2000 characters/.test(told.content));
	});
});
