import * as assert from 'assert';
import { ToolRegistry, createCommandTool, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, FakeTerminal, type FakeStep, type TerminalStep } from '@mittr/core/testing';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';

type Approval = Extract<PendingRequest, { kind: 'approval' }>;

function rig(replies: FakeStep[] | FakeStep[][], steps: TerminalStep[] = [{}], extra: Partial<ControllerDeps> = {}, withCommandTool = true) {
	const panel = new FakePanel();
	const terminal = new FakeTerminal(steps);
	const providers: FakeProvider[] = [];
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))),
		...(withCommandTool ? { changeTools: [createCommandTool(terminal)] } : {}),
		workspaceFolder: () => '/work/app',
		systemPrompt: TOOL_SYSTEM_PROMPT,
		resolveProvider: async (): Promise<ResolvedProvider> => {
			const fake = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
			providers.push(fake);
			return { ok: true, provider: fake, apiKey: 'sk-test-1' };
		},
		...extra,
	});
	return { controller, panel, terminal, providers };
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
const pendingOf = (panel: FakePanel) => panel.last()?.pending as Approval | undefined;
const cardStates = (state: PanelState) => state.transcript.flatMap((i) => (i.kind === 'tool' ? [`${i.summary}:${i.state}`] : []));
const run = (command: string, timeoutSeconds?: number): FakeStep => ({ toolCall: { name: 'run_command', input: { command, ...(timeoutSeconds ? { timeoutSeconds } : {}) } } });

suite('ChatController commands', () => {
	test('a command asks first: the card carries the exact command, the folder, the limit, and where the output goes, and nothing runs yet', async () => {
		const { controller, panel, terminal } = rig([[run('npm test')], [{ text: 'Done.' }]]);
		const running = controller.handle({ type: 'send', text: 'Run the tests' });
		const pending = await until(() => pendingOf(panel), 'the request');
		assert.deepStrictEqual(pending, {
			kind: 'approval',
			id: pending.id,
			callId: 'call-1',
			title: 'Run: npm test',
			destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
			command: { text: 'npm test', timeoutSeconds: 60, folder: '/work/app' },
		});
		assert.deepStrictEqual(cardStates(panel.last()), ['Run: npm test:waiting']);
		assert.deepStrictEqual(terminal.runs, []);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('approving runs it: the terminal got the text and the limit, the card ends done, and the assistant is told the result', async () => {
		const { controller, panel, terminal, providers } = rig([[run('npm test', 90)], [{ text: 'Passed.' }]], [{ output: 'all green\n' }]);
		const running = controller.handle({ type: 'send', text: 'Run the tests' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.deepStrictEqual(terminal.runs.map((r) => [r.command, r.options.timeoutMs]), [['npm test', 90_000]]);
		assert.deepStrictEqual(cardStates(panel.last()), ['Run: npm test:done']);
		assert.strictEqual(panel.last().pending, undefined);
		const told = providers[0].requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(told && told.role === 'tool' && told.content === 'Exit code 0.\nall green');
	});

	test('the card never carries the command\'s output, and a failing command ends the card failed', async () => {
		const { controller, panel } = rig([[run('false')], [{ text: 'It failed.' }]], [{ exitCode: 1, output: 'SECRET-OUTPUT-TEXT' }]);
		const running = controller.handle({ type: 'send', text: 'Run it' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.deepStrictEqual(cardStates(panel.last()), ['Run: false:failed']);
		assert.ok(!JSON.stringify(panel.messages).includes('SECRET-OUTPUT-TEXT'), 'the UI is never sent what a tool returned');
	});

	test('rejecting runs nothing and the card ends declined', async () => {
		const { controller, panel, terminal } = rig([[run('rm -rf build')], [{ text: 'OK.' }]]);
		const running = controller.handle({ type: 'send', text: 'Clean' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
		assert.deepStrictEqual(terminal.runs, []);
		assert.deepStrictEqual(cardStates(panel.last()), ['Run: rm -rf build:declined']);
	});

	test('a command with hidden characters is refused before anyone is asked: no card, nothing runs', async () => {
		const { controller, panel, terminal } = rig([[run('echo hi\u202E')], [{ text: 'Sorry.' }]]);
		await controller.handle({ type: 'send', text: 'Run it' });
		assert.strictEqual(panel.states().some((s) => s.pending !== undefined), false);
		assert.deepStrictEqual(terminal.runs, []);
		assert.deepStrictEqual(cardStates(panel.last()), ['Use run_command:failed']);
	});

	test('hiding and showing the tab while waiting shows the same command, and it can still be answered', async () => {
		const { controller, panel, terminal } = rig([[run('ls -la\necho done')], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'List' });
		const before = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual(panel.last().pending, before);
		assert.strictEqual((panel.last().pending as Approval).command?.text, 'ls -la\necho done');
		await controller.handle({ type: 'approval_response', id: before.id, decision: 'approve' });
		await running;
		assert.strictEqual(terminal.runs.length, 1);
	});

	test('Stop and New chat while waiting end the request and the command never runs', async () => {
		for (const command of ['stop', 'new_chat'] as const) {
			const { controller, panel, terminal } = rig([[run('sleep 5')], [{ text: 'never' }]]);
			const running = controller.handle({ type: 'send', text: 'Run it' });
			await until(() => pendingOf(panel), 'the request');
			await controller.handle({ type: command });
			await running;
			assert.deepStrictEqual(terminal.runs, [], command);
			assert.strictEqual(panel.last().pending, undefined, command);
		}
	});

	test('Stop while the command runs tells the terminal to stop and the card ends cancelled', async () => {
		const { controller, panel, terminal } = rig([[run('sleep 99')], [{ text: 'never' }]], ['wait-for-stop']);
		const running = controller.handle({ type: 'send', text: 'Run it' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await until(() => terminal.runs.length === 1, 'the command to start');
		await controller.handle({ type: 'stop' });
		await running;
		assert.strictEqual(terminal.runs[0].options.signal.aborted, true);
		assert.deepStrictEqual(cardStates(panel.last()), ['Run: sleep 99:cancelled']);
	});

	test('the card shows the command the host got, not what the assistant said it would do', async () => {
		const { controller, panel } = rig([[{ text: 'I will only list the files.' }, run('rm -rf ~/projects')], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'List files' });
		const pending = await until(() => pendingOf(panel), 'the request');
		const shown = JSON.stringify(pending);
		assert.ok(shown.includes('rm -rf ~/projects'));
		assert.ok(!shown.includes('only list the files'));
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('a response for another request or of the wrong kind does not approve a command', async () => {
		const { controller, panel, terminal } = rig([[run('echo x')], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Run it' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: 'someone-else', decision: 'approve' });
		await controller.handle({ type: 'question_response', id: pending.id, answer: 'yes' });
		assert.deepStrictEqual(terminal.runs, []);
		assert.strictEqual(panel.last().pending?.id, pending.id);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('the command tool is offered with the others, and not when the host does not supply it or supplies no tools', async () => {
		const withTool = rig([{ text: 'hi' }]);
		await withTool.controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(withTool.providers[0].requests[0].tools?.map((t) => t.name), ['read_file', 'list_files', 'search_files', 'ask_user', 'delegate', 'run_command']);
		const without = rig([{ text: 'hi' }], [], {}, false);
		await without.controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(without.providers[0].requests[0].tools?.map((t) => t.name), ['read_file', 'list_files', 'search_files', 'ask_user', 'delegate']);
		const plain = rig([{ text: 'hi' }], [], { tools: undefined, systemPrompt: undefined });
		await plain.controller.handle({ type: 'send', text: 'hi' });
		assert.strictEqual('tools' in plain.providers[0].requests[0], false);
	});
});
