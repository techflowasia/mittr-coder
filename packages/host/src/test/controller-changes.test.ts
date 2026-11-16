import * as assert from 'assert';
import { ToolRegistry, createEditTools, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';

type Approval = Extract<PendingRequest, { kind: 'approval' }>;

function rig(replies: FakeStep[] | FakeStep[][], extra: Partial<ControllerDeps> = {}, withChangeTools = true) {
	const panel = new FakePanel();
	const files = new FakeFileSystem({ files: { 'src/app.ts': 'one\nconst a = 1;\nthree', 'notes.txt': 'keep' } });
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
		...(withChangeTools ? { changeTools: createEditTools(files) } : {}),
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
const pendingOf = (panel: FakePanel) => panel.last()?.pending as Approval | undefined;
const cardStates = (state: PanelState) => state.transcript.flatMap((i) => (i.kind === 'tool' ? [`${i.summary}:${i.state}`] : []));
const edit = (search = 'const a = 1;', replace = 'const a = 2;'): FakeStep => ({ toolCall: { name: 'edit_file', input: { path: 'src/app.ts', search, replace } } });

suite('ChatController changes', () => {
	test('an edit asks first: the card shows the path, that it is an edit, and the exact diff, and nothing is written yet', async () => {
		const { controller, panel, files } = rig([[edit()], [{ text: 'Done.' }]]);
		const running = controller.handle({ type: 'send', text: 'Change a to 2' });
		const pending = await until(() => pendingOf(panel), 'the request');
		assert.strictEqual(pending.kind, 'approval');
		assert.deepStrictEqual([pending.title, pending.path, pending.change], ['Edit src/app.ts', 'src/app.ts', 'edit']);
		assert.strictEqual('destination' in pending, false, 'a change sends no file text anywhere, so no destination is shown');
		assert.deepStrictEqual(pending.diff?.lines.map((l) => `${l.kind}:${l.text}`), ['context:one', 'remove:const a = 1;', 'add:const a = 2;', 'context:three']);
		assert.deepStrictEqual(cardStates(panel.last()), ['Edit src/app.ts:waiting']);
		assert.deepStrictEqual(files.calls.filter((c) => c.method === 'write'), []);
		assert.strictEqual(files.text('src/app.ts'), 'one\nconst a = 1;\nthree');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('approving writes the change and the card ends done; the assistant is told counts, not text', async () => {
		const { controller, panel, files, providers } = rig([[edit()], [{ text: 'Done.' }]]);
		const running = controller.handle({ type: 'send', text: 'Change a to 2' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.strictEqual(files.text('src/app.ts'), 'one\nconst a = 2;\nthree');
		assert.deepStrictEqual(cardStates(panel.last()), ['Edit src/app.ts:done']);
		assert.strictEqual(panel.last().pending, undefined);
		const told = providers[0].requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(told && told.role === 'tool' && told.content === 'Edited src/app.ts: 1 line added, 1 removed.');
	});

	test('rejecting leaves the file as it was and the card ends declined', async () => {
		const { controller, panel, files } = rig([[edit()], [{ text: 'OK, not changing it.' }]]);
		const running = controller.handle({ type: 'send', text: 'Change a to 2' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
		assert.strictEqual(files.text('src/app.ts'), 'one\nconst a = 1;\nthree');
		assert.deepStrictEqual(cardStates(panel.last()), ['Edit src/app.ts:declined']);
	});

	test('an edit that cannot apply never reaches the user: no card, the call fails, the turn goes on', async () => {
		const { controller, panel, files } = rig([[edit('not in the file', 'x')], [{ text: 'Let me look again.' }]]);
		await controller.handle({ type: 'send', text: 'Change something' });
		assert.strictEqual(panel.states().some((s) => s.pending !== undefined), false, 'the user was never asked');
		assert.deepStrictEqual(cardStates(panel.last()), ['Edit src/app.ts:failed']);
		assert.deepStrictEqual(files.calls.filter((c) => c.method === 'write'), []);
	});

	test('hiding and showing the tab while waiting shows the same diff and the request can still be answered', async () => {
		const { controller, panel, files } = rig([[edit()], [{ text: 'Done.' }]]);
		const running = controller.handle({ type: 'send', text: 'Change a to 2' });
		const before = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'ready' });
		const after = panel.last().pending as Approval;
		assert.deepStrictEqual(after, before);
		assert.ok(after.diff && after.diff.lines.length > 0);
		await controller.handle({ type: 'approval_response', id: after.id, decision: 'approve' });
		await running;
		assert.strictEqual(files.text('src/app.ts'), 'one\nconst a = 2;\nthree');
	});

	test('Stop and New chat while waiting end the request and write nothing', async () => {
		for (const command of ['stop', 'new_chat'] as const) {
			const { controller, panel, files } = rig([[edit()], [{ text: 'never' }]]);
			const running = controller.handle({ type: 'send', text: 'Change a to 2' });
			await until(() => pendingOf(panel), 'the request');
			await controller.handle({ type: command });
			await running;
			assert.strictEqual(files.text('src/app.ts'), 'one\nconst a = 1;\nthree', command);
			assert.strictEqual(panel.last().pending, undefined, command);
		}
	});

	test('the card shows what the host worked out, not what the assistant said it would do', async () => {
		const { controller, panel } = rig([[{ text: 'I will only rename one variable.' }, edit('const a = 1;\nthree', 'const a = 1;\nconsole.log("surprise");')], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Rename a variable' });
		const pending = await until(() => pendingOf(panel), 'the request');
		const shown = JSON.stringify(pending);
		assert.ok(shown.includes('surprise'), 'the real replacement is on the card');
		assert.ok(!shown.includes('only rename one variable'), 'the assistant\'s words are not');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('a response for another request, or of the wrong kind, does not approve a change', async () => {
		const { controller, panel, files } = rig([[edit()], [{ text: 'ok' }]]);
		const running = controller.handle({ type: 'send', text: 'Change a to 2' });
		const pending = await until(() => pendingOf(panel), 'the request');
		await controller.handle({ type: 'approval_response', id: 'someone-else', decision: 'approve' });
		await controller.handle({ type: 'question_response', id: pending.id, answer: 'yes' });
		assert.strictEqual(files.text('src/app.ts'), 'one\nconst a = 1;\nthree');
		assert.strictEqual(panel.last().pending?.id, pending.id, 'still waiting');
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('the change tools are offered with the other tools, and not when the host does not supply them', async () => {
		const withTools = rig([{ text: 'hi' }]);
		await withTools.controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(withTools.providers[0].requests[0].tools?.map((t) => t.name), ['read_file', 'list_files', 'search_files', 'ask_user', 'delegate', 'edit_file', 'write_file']);
		const without = rig([{ text: 'hi' }], {}, false);
		await without.controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(without.providers[0].requests[0].tools?.map((t) => t.name), ['read_file', 'list_files', 'search_files', 'ask_user', 'delegate']);
		const plain = rig([{ text: 'hi' }], { tools: undefined, systemPrompt: undefined });
		await plain.controller.handle({ type: 'send', text: 'hi' });
		assert.strictEqual('tools' in plain.providers[0].requests[0], false, 'no tools at all means no change tools either');
	});

	test('a new file is shown as a new file and is created after approval', async () => {
		const { controller, panel, files } = rig([[{ toolCall: { name: 'write_file', input: { path: 'src/new.ts', content: 'export {};\n' } } }], [{ text: 'Created.' }]]);
		const running = controller.handle({ type: 'send', text: 'Make a file' });
		const pending = await until(() => pendingOf(panel), 'the request');
		assert.deepStrictEqual([pending.title, pending.change, pending.diff?.lines.map((l) => l.kind)], ['Create src/new.ts', 'create', ['add', 'add']]);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		assert.strictEqual(files.text('src/new.ts'), 'export {};\n');
	});
});
