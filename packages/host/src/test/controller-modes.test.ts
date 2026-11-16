import * as assert from 'assert';
import { ToolRegistry, createCommandTool, createDiagnosticsTool, createEditTools, createReadTools } from '@mittr/core';
import { FakeDiagnostics, FakeFileSystem, FakeProvider, FakeTerminal, type FakeStep } from '@mittr/core/testing';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { ChatController, type ControllerDeps } from '../controller';
import { ConversationStore } from '../history-store';
import { KeyStore } from '../keys';
import { systemPromptFor } from '../modes';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';

function rig(replies: FakeStep[][], extra: Partial<ControllerDeps> = {}) {
	const panel = new FakePanel();
	const files = new FakeFileSystem({ files: { 'src/app.ts': 'export const a = 1;\n' } });
	const terminal = new FakeTerminal([{ output: 'ok' }, { output: 'ok' }]);
	const memory = new MemoryFiles();
	const store = new ConversationStore(memory);
	const shared = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry([...createReadTools(files), createDiagnosticsTool(new FakeDiagnostics([]))]),
		changeTools: [...createEditTools(files), createCommandTool(terminal)],
		workspaceFolder: () => '/work/app',
		systemPrompt: systemPromptFor,
		history: { store, enabled: () => true, trusted: () => true },
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: shared, apiKey: 'sk-test-1' }),
		...extra,
	});
	return { controller, panel, files, terminal, shared, store, memory };
}

const setMode = (c: ChatController, mode: unknown) => c.handle({ type: 'set_mode', mode } as never);
const send = (c: ChatController, text: string) => c.handle({ type: 'send', text });
const toolNames = (shared: FakeProvider, request: number) => (shared.requests[request].tools ?? []).map((t) => t.name);
const edit = (): FakeStep => ({ toolCall: { name: 'edit_file', input: { path: 'src/app.ts', search: 'a = 1', replace: 'a = 2' } } });
const command = (): FakeStep => ({ toolCall: { name: 'run_command', input: { command: 'npm test' } } });
const results = (state: PanelState) => state.transcript.flatMap((i) => (i.kind === 'tool' ? [`${i.summary}:${i.state}`] : []));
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

suite('ChatController modes', () => {
	test('a new chat is in Code and the first turn offers every tool and the Code prompt', async () => {
		const { controller, panel, shared } = rig([[{ text: 'hi' }]]);
		await controller.handle({ type: 'ready' });
		assert.strictEqual(panel.last().mode, 'code');
		await send(controller, 'hello');
		assert.deepStrictEqual(toolNames(shared, 0), ['read_file', 'list_files', 'search_files', 'get_diagnostics', 'ask_user', 'delegate', 'edit_file', 'write_file', 'run_command']);
		assert.strictEqual(shared.requests[0].system, systemPromptFor('code'));
	});

	test('Architect offers only reading tools and says so in the prompt', async () => {
		const { controller, panel, shared } = rig([[{ text: 'plan' }]]);
		await setMode(controller, 'architect');
		assert.strictEqual(panel.last().mode, 'architect');
		await send(controller, 'plan it');
		assert.deepStrictEqual(toolNames(shared, 0), ['read_file', 'list_files', 'search_files', 'get_diagnostics', 'ask_user', 'delegate']);
		assert.strictEqual(shared.requests[0].system, systemPromptFor('architect'));
	});

	test('in Architect an edit is an unknown tool: the user is not asked and the file does not change', async () => {
		const { controller, panel, files, shared } = rig([[edit()], [{ text: 'I cannot edit here.' }]]);
		await setMode(controller, 'architect');
		await send(controller, 'change it');
		assert.strictEqual(panel.last().pending, undefined);
		assert.strictEqual(files.calls.filter((c) => c.method === 'write').length, 0);
		const told = shared.requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(told && told.role === 'tool' && /Unknown tool "edit_file"/.test(told.content));
		assert.strictEqual(panel.last().running, false);
	});

	test('in Architect a command is never run and never asked about', async () => {
		const { controller, panel, terminal } = rig([[command()], [{ text: 'no' }]]);
		await setMode(controller, 'architect');
		await send(controller, 'run tests');
		assert.strictEqual(panel.last().pending, undefined);
		assert.deepStrictEqual(terminal.runs, []);
	});

	test('in Debug a command still asks, and runs only after approval', async () => {
		const { controller, panel, terminal } = rig([[command()], [{ text: 'done' }]]);
		await setMode(controller, 'debug');
		const running = send(controller, 'run tests');
		const pending = await until(() => panel.last()?.pending as Extract<PendingRequest, { kind: 'approval' }> | undefined, 'the request');
		assert.strictEqual(pending.command?.text, 'npm test');
		assert.deepStrictEqual(terminal.runs, []);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.strictEqual(terminal.runs.length, 1);
	});

	test('in Debug an edit is an unknown tool', async () => {
		const { controller, panel, shared } = rig([[edit()], [{ text: 'no' }]]);
		await setMode(controller, 'debug');
		await send(controller, 'fix it');
		assert.strictEqual(panel.last().pending, undefined);
		assert.deepStrictEqual(results(panel.last()), ['Use edit_file:failed']);
		assert.ok(!toolNames(shared, 0).includes('edit_file'));
	});

	test('auto-approve for edits does not widen Architect', async () => {
		const { controller, panel, files } = rig([[edit()], [{ text: 'no' }]], {
			autoApprove: { settings: () => ({ editFile: true, createFile: true, commands: [] }), trusted: () => true },
		});
		await setMode(controller, 'architect');
		await send(controller, 'change it');
		assert.deepStrictEqual(results(panel.last()), ['Use edit_file:failed']);
		assert.strictEqual(files.calls.filter((c) => c.method === 'write').length, 0);
	});

	test('the mode cannot be changed while a reply runs, and the running turn keeps its tools', async () => {
		const { controller, panel, shared } = rig([[command()], [{ text: 'done' }]]);
		const running = send(controller, 'run tests');
		const pending = await until(() => panel.last()?.pending as Extract<PendingRequest, { kind: 'approval' }> | undefined, 'the request');
		await setMode(controller, 'architect');
		assert.strictEqual(panel.last().mode, 'code');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
		assert.ok(toolNames(shared, 1).includes('run_command'));
	});

	test('an unknown mode is ignored', async () => {
		const { controller, panel } = rig([[{ text: 'x' }]]);
		await setMode(controller, 'architect');
		for (const bad of ['admin', '', 5, undefined, null]) {
			await setMode(controller, bad);
		}
		assert.strictEqual(panel.last().mode, 'architect');
	});

	test('changing the mode keeps the conversation, and the next turn has the new tools', async () => {
		const { controller, shared } = rig([[{ text: 'first' }], [{ text: 'second' }]]);
		await send(controller, 'one');
		await setMode(controller, 'architect');
		await send(controller, 'two');
		assert.deepStrictEqual(shared.requests[1].messages.map((m) => m.role), ['user', 'assistant', 'user']);
		assert.ok(!toolNames(shared, 1).includes('edit_file'));
		assert.ok(toolNames(shared, 0).includes('edit_file'));
	});

	test('New chat returns to Code', async () => {
		const { controller, panel } = rig([[{ text: 'x' }]]);
		await setMode(controller, 'debug');
		await controller.handle({ type: 'new_chat' });
		assert.strictEqual(panel.last().mode, 'code');
	});

	test('the mode is saved with the conversation and comes back when it is opened', async () => {
		const { controller, panel, store } = rig([[{ text: 'a' }]]);
		await setMode(controller, 'debug');
		await send(controller, 'hello');
		const [entry] = await store.list();
		const stored = await store.load(entry.id);
		assert.ok(stored.ok && stored.value.mode === 'debug');
		await controller.handle({ type: 'new_chat' });
		assert.strictEqual(panel.last().mode, 'code');
		await controller.handle({ type: 'history_open', id: entry.id });
		assert.strictEqual(panel.last().mode, 'debug');
	});

	test('a conversation saved without a mode, or with an unknown one, opens in Code', async () => {
		const { controller, panel, store, memory } = rig([[{ text: 'a' }]]);
		await send(controller, 'hello');
		const [entry] = await store.list();
		const name = `${entry.id}.json`;
		const raw = JSON.parse(memory.files.get(name)!);
		for (const mode of [undefined, 'admin', 7]) {
			const copy = { ...raw };
			if (mode === undefined) {
				delete copy.mode;
			} else {
				copy.mode = mode;
			}
			memory.files.set(name, JSON.stringify(copy));
			await setMode(controller, 'architect');
			await controller.handle({ type: 'history_open', id: entry.id });
			assert.strictEqual(panel.last().mode, 'code', String(mode));
		}
	});
});
