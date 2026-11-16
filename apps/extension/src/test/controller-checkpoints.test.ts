import * as assert from 'assert';
import { ToolRegistry, createCommandTool, createEditTools, createReadTools } from '@mittr/core';
import { FakeProvider, FakeTerminal, type FakeStep } from '@mittr/core/testing';
import type { PanelState } from '@mittr/protocol';
import { CheckpointStore } from '../checkpoints';
import { ChatController, type ControllerDeps } from '../controller';
import { ConversationStore } from '../history-store';
import { KeyStore } from '../keys';
import { systemPromptFor } from '../modes';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';
import { MemoryWorkspace } from './memory-workspace';

const AUTO = { editFile: true, createFile: true, commands: ['npm test'] };

function rig(replies: FakeStep[][], extra: Partial<ControllerDeps> = {}, makeStore?: () => CheckpointStore) {
	let counter = 0;
	const store = makeStore ? makeStore() : new CheckpointStore(() => `cp-${++counter}`);
	const panel = new FakePanel();
	const ws = new MemoryWorkspace({ 'src/app.ts': 'const a = 1;\n', 'src/other.ts': 'export const o = 1;\n' });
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
		tools: new ToolRegistry(createReadTools(ws)),
		changeTools: [...createEditTools(store.wrap(ws)), createCommandTool(new FakeTerminal([{ output: 'ok' }]))],
		workspaceFolder: () => '/work/app',
		systemPrompt: systemPromptFor,
		autoApprove: { settings: () => AUTO, trusted: () => true },
		checkpoints: { store, files: ws },
		history: { store: new ConversationStore(memory), enabled: () => true, trusted: () => true },
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: shared, apiKey: 'sk-test-1' }),
		...extra,
	});
	return { controller, panel, ws, shared, store };
}

const edit = (path: string, search: string, replace: string): FakeStep => ({ toolCall: { name: 'edit_file', input: { path, search, replace } } });
const create = (path: string, content: string): FakeStep => ({ toolCall: { name: 'write_file', input: { path, content } } });
const ask = (): FakeStep => ({ toolCall: { name: 'ask_user', input: { question: 'Which one?' } } });
const send = (c: ChatController, text: string) => c.handle({ type: 'send', text });
const notices = (state: PanelState) => state.transcript.flatMap((i) => (i.kind === 'notice' ? [i.text] : []));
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

suite('ChatController checkpoints', () => {
	test('after a reply that changed files the chat offers to undo it: paths and actions, nothing else', async () => {
		const { controller, panel } = rig([[edit('src/app.ts', 'a = 1', 'a = 2'), create('notes/plan.md', 'THE-PLAN-TEXT')], [{ text: 'Done.' }]]);
		await send(controller, 'change it');
		assert.deepStrictEqual(panel.last().checkpoint, {
			id: 'cp-1',
			files: [
				{ path: 'src/app.ts', action: 'restore' },
				{ path: 'notes/plan.md', action: 'delete' },
			],
			commandRan: false,
		});
		// Every state the chat was ever sent: the checkpoint in it holds paths and actions, never the text of any file.
		const offered = JSON.stringify(panel.messages.map((m) => ('state' in m ? m.state.checkpoint : undefined)));
		assert.ok(offered.includes('src/app.ts') && !offered.includes('THE-PLAN-TEXT') && !offered.includes('const a'), offered);
	});

	test('a reply that changed nothing offers nothing, and neither does a rejected one', async () => {
		const { controller, panel } = rig([[{ text: 'Just words.' }]]);
		await send(controller, 'hello');
		assert.strictEqual(panel.last().checkpoint, undefined);
	});

	test('undo puts the files back, tells the chat, hides the bar, and the assistant is told once with the next message', async () => {
		const { controller, panel, ws, shared } = rig([[edit('src/app.ts', 'a = 1', 'a = 2'), create('notes/plan.md', 'plan')], [{ text: 'Done.' }], [{ text: 'Next.' }], [{ text: 'Again.' }]]);
		await send(controller, 'change it');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 1;\n');
		assert.strictEqual(ws.files.has('notes/plan.md'), false);
		assert.strictEqual(panel.last().checkpoint, undefined);
		assert.deepStrictEqual(notices(panel.last()), ['Undid the assistant\'s changes to notes/plan.md, src/app.ts.']);
		await send(controller, 'what now?');
		const first = shared.requests[2].messages.at(-1);
		assert.ok(first && first.role === 'user' && /<editor_note>\nThe user undid your changes to notes\/plan\.md, src\/app\.ts: those files are as they were before your change\.\n<\/editor_note>/.test(first.content));
		await send(controller, 'and then?');
		const second = shared.requests[3].messages.at(-1);
		assert.ok(second && second.role === 'user' && !second.content.includes('editor_note'), 'told once');
	});

	test('a file changed after the assistant\'s edit is left alone and named, and the rest is undone', async () => {
		const { controller, panel, ws } = rig([[edit('src/app.ts', 'a = 1', 'a = 2'), edit('src/other.ts', 'o = 1', 'o = 2')], [{ text: 'Done.' }]]);
		await send(controller, 'change both');
		ws.files.set('src/app.ts', 'const a = 2; // the user added this\n');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 2; // the user added this\n');
		assert.strictEqual(ws.files.get('src/other.ts'), 'export const o = 1;\n');
		assert.deepStrictEqual(notices(panel.last()), ['Undid the assistant\'s changes to src/other.ts. Left alone: src/app.ts (it was changed after the assistant\'s edit).']);
	});

	test('a stale or unknown id does nothing, and so does a second undo', async () => {
		const { controller, panel, ws } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }]]);
		await send(controller, 'change it');
		await controller.handle({ type: 'undo_changes', id: 'cp-99' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 2;\n');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(notices(panel.last()).length, 1);
	});

	test('while a reply runs there is no bar and an undo is ignored; a stopped reply still keeps its changes', async () => {
		const { controller, panel, ws } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }], [edit('src/other.ts', 'o = 1', 'o = 2'), ask()]]);
		await send(controller, 'first');
		const running = send(controller, 'second');
		await until(() => panel.last()?.pending, 'the question');
		assert.strictEqual(panel.last().checkpoint, undefined, 'no bar while running');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 2;\n', 'an undo while running does nothing');
		await controller.handle({ type: 'stop' });
		await running;
		assert.deepStrictEqual(panel.last().checkpoint?.files, [{ path: 'src/other.ts', action: 'restore' }]);
	});

	test('an older reply can be undone after the newer one is', async () => {
		const { controller, panel, ws } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'one' }], [edit('src/app.ts', 'a = 2', 'a = 3')], [{ text: 'two' }]]);
		await send(controller, 'first');
		await send(controller, 'second');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 3;\n', 'the older one is not the newest');
		await controller.handle({ type: 'undo_changes', id: 'cp-2' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 2;\n');
		assert.strictEqual(panel.last().checkpoint?.id, 'cp-1');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 1;\n');
	});

	test('the bar says when a command ran in the reply', async () => {
		const { controller, panel } = rig([[edit('src/app.ts', 'a = 1', 'a = 2'), { toolCall: { name: 'run_command', input: { command: 'npm test' } } }], [{ text: 'Done.' }]]);
		await send(controller, 'change and test');
		assert.strictEqual(panel.last().checkpoint?.commandRan, true);
	});

	test('changes the user approved one by one are recorded too', async () => {
		const { controller, panel, ws } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }]], { autoApprove: undefined });
		const running = send(controller, 'change it');
		const pending = await until(() => panel.last()?.pending, 'the approval');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.deepStrictEqual(panel.last().checkpoint?.files, [{ path: 'src/app.ts', action: 'restore' }]);
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.strictEqual(ws.files.get('src/app.ts'), 'const a = 1;\n');
	});

	test('a rejected change leaves nothing to undo', async () => {
		const { controller, panel } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Okay.' }]], { autoApprove: undefined });
		const running = send(controller, 'change it');
		const pending = await until(() => panel.last()?.pending, 'the approval');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
		assert.strictEqual(panel.last().checkpoint, undefined);
	});

	test('New chat forgets the checkpoints and the note for the assistant', async () => {
		const { controller, panel, shared } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }], [{ text: 'Fresh.' }]]);
		await send(controller, 'change it');
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		await controller.handle({ type: 'new_chat' });
		assert.strictEqual(panel.last().checkpoint, undefined);
		await send(controller, 'hello');
		const last = shared.requests[2].messages.at(-1);
		assert.ok(last && last.role === 'user' && !last.content.includes('editor_note'));
	});

	test('opening a saved conversation forgets the checkpoints', async () => {
		const { controller, panel } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }]]);
		await send(controller, 'change it');
		assert.ok(panel.last().checkpoint);
		await controller.handle({ type: 'history_show' });
		const entry = panel.last().history?.entries[0];
		assert.ok(entry);
		await controller.handle({ type: 'history_open', id: entry.id });
		assert.strictEqual(panel.last().checkpoint, undefined);
	});

	test('changes too large to keep are reported, not silently dropped', async () => {
		class TooLarge extends CheckpointStore {
			override end(): 'too_large' {
				return 'too_large';
			}
		}
		const { controller, panel } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }]], {}, () => new TooLarge(() => 'x'));
		await send(controller, 'change it');
		assert.ok(notices(panel.last()).includes('The changes in this reply are too large to undo.'));
		assert.strictEqual(panel.last().checkpoint, undefined);
	});

	test('the assistant has no tool that deletes a file, in any mode', async () => {
		for (const mode of ['code', 'architect', 'debug'] as const) {
			const { controller, shared } = rig([[{ text: 'hi' }]]);
			await controller.handle({ type: 'set_mode', mode });
			await send(controller, 'hello');
			const names = (shared.requests[0].tools ?? []).map((t) => t.name);
			assert.ok(names.length > 0 && !names.some((n) => /delete|remove|undo|rollback/i.test(n)), `${mode}: ${names.join(', ')}`);
		}
	});

	test('without checkpoints configured, nothing is offered and an undo is ignored', async () => {
		const { controller, panel } = rig([[edit('src/app.ts', 'a = 1', 'a = 2')], [{ text: 'Done.' }]], { checkpoints: undefined });
		await send(controller, 'change it');
		assert.strictEqual(panel.last().checkpoint, undefined);
		await controller.handle({ type: 'undo_changes', id: 'cp-1' });
		assert.deepStrictEqual(notices(panel.last()), []);
	});
});
