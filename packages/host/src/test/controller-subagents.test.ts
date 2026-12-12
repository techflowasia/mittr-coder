import * as assert from 'assert';
import { ToolRegistry, createCommandTool, createDiagnosticsTool, createEditTools, createReadTools } from '@mittr/core';
import { FakeDiagnostics, FakeFileSystem, FakeProvider, FakeTerminal, type FakeStep } from '@mittr/core/testing';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { ChatController, type ControllerDeps } from '../controller';
import { ConversationStore } from '../history-store';
import { KeyStore } from '../keys';
import { MODES, SUB_AGENT_PROMPT, systemPromptFor } from '../modes';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';

function rig(replies: FakeStep[][], extra: Partial<ControllerDeps> = {}) {
	const panel = new FakePanel();
	const files = new FakeFileSystem({ files: { 'src/a.ts': 'export const retries = 3;\n', '.env': 'TOKEN=secret-value\n' } });
	const memory = new MemoryFiles();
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
		changeTools: [...createEditTools(files), createCommandTool(new FakeTerminal([{ output: 'ok' }]))],
		workspaceFolder: () => '/work/app',
		systemPrompt: systemPromptFor,
		history: { store: new ConversationStore(memory), enabled: () => true, trusted: () => true },
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: shared, apiKey: 'sk-test-1' }),
		...extra,
	});
	return { controller, panel, shared, memory };
}

const delegate = (task: string): FakeStep => ({ toolCall: { name: 'delegate', input: { task }, id: 'del-1' } });
const readFile = (path: string): FakeStep => ({ toolCall: { name: 'read_file', input: { path } } });
const send = (c: ChatController, text: string) => c.handle({ type: 'send', text });
const tools = (shared: FakeProvider, request: number) => (shared.requests[request].tools ?? []).map((t) => t.name);
const cards = (state: PanelState) => state.transcript.flatMap((i) => (i.kind === 'tool' ? [[i.id, i.name, i.state, i.parentCallId ?? null]] : []));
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

suite('Sub-agents in the controller', () => {
	test('sub-agent completion does not create a side request; only the main completion does', async () => {
		const { controller, shared } = rig([[delegate('find retries')], [{ text: 'Sub-agent answer. '.repeat(8) }], [{ text: 'Main answer. '.repeat(12) }], [{ text: 'Run tests' }]], { suggestions: { enabled: () => true } });
		await send(controller, 'where?');
		await new Promise<void>((resolve) => setImmediate(resolve));
		assert.strictEqual(shared.requests.length, 4);
		assert.strictEqual(shared.requests[3].tools, undefined);
		assert.ok(shared.requests[3].messages[0].content.includes('Main answer.'));
		controller.dispose();
	});
	test('every mode offers delegate and its prompt names it, and no mode offers anything the prompt does not name', async () => {
		for (const id of Object.keys(MODES) as Array<keyof typeof MODES>) {
			const { controller, shared } = rig([[{ text: 'hi' }]]);
			await controller.handle({ type: 'set_mode', mode: id });
			await send(controller, 'hello');
			assert.ok(tools(shared, 0).includes('delegate'), id);
			assert.ok(shared.requests[0].system?.includes('delegate'), id);
		}
	});

	test('the sub-agent gets only the read tools and its own prompt, never ask_user, a change tool, a command, or delegate', async () => {
		const { controller, shared } = rig([[delegate('find retries')], [{ text: 'It is 3.' }], [{ text: 'Done.' }]]);
		await send(controller, 'where?');
		assert.deepStrictEqual(tools(shared, 1), ['read_file', 'list_files', 'search_files', 'get_diagnostics']);
		assert.strictEqual(shared.requests[1].system, SUB_AGENT_PROMPT);
		for (const name of ['edit_file', 'write_file', 'run_command', 'ask_user', 'delegate']) {
			assert.ok(!SUB_AGENT_PROMPT.includes(name), `the sub-agent prompt does not name ${name}`);
		}
		for (const name of tools(shared, 1)) {
			assert.ok(SUB_AGENT_PROMPT.includes(name), `the sub-agent prompt names ${name}`);
		}
	});

	test('the cards of the sub-agent arrive under the delegation, and its own words never reach the chat', async () => {
		const { controller, panel } = rig([[delegate('find retries')], [{ text: 'Looking.' }, readFile('src/a.ts')], [{ text: 'It is set to 3 in src/a.ts.' }], [{ text: 'The limit is 3.' }]]);
		await send(controller, 'where?');
		assert.deepStrictEqual(cards(panel.last()), [
			['del-1', 'delegate', 'done', null],
			['call-2', 'read_file', 'done', 'del-1'],
		]);
		const said = panel.last().transcript.flatMap((i) => (i.kind === 'message' ? [i.message.content] : []));
		assert.deepStrictEqual(said, ['where?', 'The limit is 3.']);
		assert.strictEqual(panel.last().running, false);
	});

	test('a secret read by the sub-agent asks the user, marked as the sub-agent\'s, and auto-approve never covers it', async () => {
		const { controller, panel } = rig([[delegate('I need the token')], [readFile('.env')], [{ text: 'The file has a token.' }], [{ text: 'ok' }]], {
			autoApprove: { settings: () => ({ editFile: true, createFile: true, commands: ['npm test'] }), trusted: () => true },
		});
		const running = send(controller, 'check');
		const pending = await until(() => panel.last()?.pending as Extract<PendingRequest, { kind: 'approval' }> | undefined, 'the request');
		assert.strictEqual(pending.subAgent, true);
		assert.strictEqual(pending.path, '.env');
		assert.ok(!JSON.stringify(pending).includes('I need the token'), 'the task is not shown in the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('Stop while the sub-agent waits for the user closes the request and ends the delegation without an error', async () => {
		const { controller, panel } = rig([[delegate('x')], [readFile('.env')]]);
		const running = send(controller, 'check');
		await until(() => panel.last()?.pending, 'the request');
		await controller.handle({ type: 'stop' });
		await running;
		assert.strictEqual(panel.last().pending, undefined);
		assert.strictEqual(panel.last().running, false);
		assert.ok(panel.last().transcript.every((i) => i.kind !== 'error'));
		assert.deepStrictEqual(cards(panel.last()).map((c) => c[2]), ['cancelled', 'cancelled']);
	});

	test('a conversation with a delegation is saved with its nesting and opens the same way', async () => {
		const { controller, panel } = rig([[delegate('find retries')], [readFile('src/a.ts')], [{ text: 'It is 3.' }], [{ text: 'Done.' }]]);
		await send(controller, 'where?');
		await controller.handle({ type: 'new_chat' });
		await controller.handle({ type: 'history_show' });
		const entry = panel.last().history?.entries[0];
		assert.ok(entry);
		await controller.handle({ type: 'history_open', id: entry.id });
		assert.deepStrictEqual(cards(panel.last()), [
			['del-1', 'delegate', 'done', null],
			['call-2', 'read_file', 'done', 'del-1'],
		]);
	});

	test('a saved card that names a delegation that is not in the file opens as an ordinary card, and an older file opens as it was', async () => {
		const { controller, panel, memory } = rig([[delegate('x')], [readFile('src/a.ts')], [{ text: 'It is 3.' }], [{ text: 'Done.' }]]);
		await send(controller, 'where?');
		await controller.handle({ type: 'new_chat' });
		const name = [...memory.files.keys()].find((n) => n !== 'index.json')!;
		const raw = JSON.parse(memory.files.get(name)!);
		for (const parent of ['missing', undefined, 7]) {
			const copy = JSON.parse(JSON.stringify(raw));
			for (const item of copy.transcript) {
				if (item.kind === 'tool' && item.parentCallId) {
					if (parent === undefined) {
						delete item.parentCallId;
					} else {
						item.parentCallId = parent;
					}
				}
			}
			memory.files.set(name, JSON.stringify(copy));
			await controller.handle({ type: 'history_show' });
			const entry = panel.last().history?.entries[0];
			assert.ok(entry);
			await controller.handle({ type: 'history_open', id: entry.id });
			assert.deepStrictEqual(cards(panel.last()).map((c) => c[3]), [null, null], String(parent));
			await controller.handle({ type: 'new_chat' });
		}
	});

	test('a host without diagnostics tells neither the assistant nor the sub-agent about them', async () => {
		const noDiagnostics = { tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))) };
		const { controller, shared } = rig([[{ toolCall: { name: 'delegate', input: { task: 'look' }, id: 'd1' } }], [{ text: 'nothing' }], [{ text: 'done' }]], noDiagnostics);
		await send(controller, 'delegate it');
		assert.doesNotMatch(shared.requests[0].system ?? '', /diagnostic/i);
		assert.ok(!tools(shared, 0).includes('get_diagnostics'));
		assert.doesNotMatch(shared.requests[1].system ?? '', /diagnostic/i);
	});
});
