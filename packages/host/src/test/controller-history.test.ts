import * as assert from 'assert';
import { ToolRegistry, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController } from '../controller';
import { ConversationStore, SECRET_NOTE } from '../history-store';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';

interface Options {
	enabled?: boolean;
	trusted?: boolean;
	withStore?: boolean;
}

function rig(replies: FakeStep[] | FakeStep[][], options: Options = {}) {
	const panel = new FakePanel();
	const memory = new MemoryFiles();
	const store = new ConversationStore(memory);
	const live = { enabled: options.enabled ?? true, trusted: options.trusted ?? true };
	let clock = 1_000;
	let n = 0;
	const shared = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	const files = new FakeFileSystem({ files: { '.env': 'API_TOKEN=SECRET-12345', 'src/app.ts': 'export const a = 1;' } });
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		now: () => (clock += 1_000),
		tools: new ToolRegistry(createReadTools(files)),
		systemPrompt: TOOL_SYSTEM_PROMPT,
		...(options.withStore === false ? {} : { history: { store, enabled: () => live.enabled, trusted: () => live.trusted } }),
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: shared, apiKey: 'sk-test-1' }),
	});
	return { controller, panel, memory, store, shared, live };
}

const send = (c: ChatController, text: string) => c.handle({ type: 'send', text });
const saved = (memory: MemoryFiles) => [...memory.files.keys()].filter((n) => n !== 'index.json');
const everythingOnDisk = (memory: MemoryFiles) => [...memory.files.values()].join('\n');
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
const cards = (s: PanelState) => s.transcript.flatMap((i) => (i.kind === 'tool' ? [`${i.summary}:${i.state}`] : []));
const said = (s: PanelState) => s.transcript.flatMap((i) => (i.kind === 'message' ? [`${i.message.role}: ${i.message.content}`] : []));
/** The reply has started streaming: the host forwarded its first text to the UI. */
const partialSeen = (panel: FakePanel) => panel.messages.some((m) => m.type === 'event' && m.event.type === 'message_delta' && m.event.text.includes('partial'));
const read = (path: string): FakeStep => ({ toolCall: { name: 'read_file', input: { path } } });

suite('ChatController history: saving', () => {
	test('a conversation is saved after a reply, titled by the first message, and nothing else is written', async () => {
		const { controller, memory, store } = rig([[{ text: 'Hello.' }]]);
		await send(controller, 'Fix the failing test in calc.js');
		assert.deepStrictEqual((await store.list()).map((s) => [s.title, s.messages]), [['Fix the failing test in calc.js', 2]]);
		assert.deepStrictEqual([...memory.files.keys()].sort(), ['id1.json'.replace('id1', (await store.list())[0].id), 'index.json'].sort());
	});

	test('the same conversation is updated, not saved twice, after the next reply', async () => {
		const { controller, store } = rig([[{ text: 'one' }], [{ text: 'two' }]]);
		await send(controller, 'first');
		await send(controller, 'second');
		const list = await store.list();
		assert.strictEqual(list.length, 1);
		assert.strictEqual(list[0].messages, 4);
		assert.strictEqual(list[0].title, 'first');
	});

	test('a reply that was stopped is saved as it stands, with nothing left waiting or running', async () => {
		const { controller, panel, store } = rig([[{ text: 'partial ' }, { waitForAbort: true }]]);
		const running = send(controller, 'Think for a long time');
		await until(() => partialSeen(panel), 'the partial reply');
		await controller.handle({ type: 'stop' });
		await running;
		const list = await store.list();
		assert.strictEqual(list.length, 1);
		const loaded = await store.load(list[0].id);
		assert.ok(loaded.ok);
		assert.ok(loaded.ok && loaded.value.transcript.every((i) => i.kind !== 'tool' || (i.state !== 'running' && i.state !== 'waiting')));
	});

	test('New chat saves the conversation it leaves, and the next message starts a new saved conversation', async () => {
		const { controller, store, panel } = rig([[{ text: 'one' }], [{ text: 'two' }]]);
		await send(controller, 'first topic');
		await controller.handle({ type: 'new_chat' });
		assert.deepStrictEqual(panel.last().transcript, []);
		await send(controller, 'second topic');
		assert.deepStrictEqual((await store.list()).map((s) => s.title).sort(), ['first topic', 'second topic']);
	});

	test('New chat before anything was sent saves nothing', async () => {
		const { controller, memory } = rig([[{ text: 'x' }]]);
		await controller.handle({ type: 'new_chat' });
		assert.deepStrictEqual([...memory.files.keys()], []);
	});

	test('New chat while a reply is running lets the reply end, saves it, and starts empty with no old history', async () => {
		const { controller, panel, store, shared } = rig([[{ text: 'partial ' }, { waitForAbort: true }], [{ text: 'fresh' }]]);
		const running = send(controller, 'old topic');
		await until(() => partialSeen(panel), 'the partial reply');
		await controller.handle({ type: 'new_chat' });
		await running;
		assert.deepStrictEqual(panel.last().transcript, []);
		assert.deepStrictEqual((await store.list()).map((s) => s.title), ['old topic']);
		await send(controller, 'new topic');
		const roles = shared.requests[1].messages.map((m) => `${m.role}:${'content' in m ? m.content : ''}`);
		assert.deepStrictEqual(roles, ['user:new topic'], 'the new conversation does not carry the old one');
	});

	test('closing the tab saves the conversation', async () => {
		const { controller, store } = rig([[{ text: 'ok' }]]);
		await send(controller, 'a question');
		controller.dispose();
		await new Promise((r) => setTimeout(r, 20));
		assert.strictEqual((await store.list()).length, 1);
	});

	test('closing the tab in the middle of a reply saves what there was, once the reply has ended', async () => {
		const { controller, panel, store } = rig([[{ text: 'partial ' }, { waitForAbort: true }]]);
		const running = send(controller, 'a long task');
		await until(() => partialSeen(panel), 'the partial reply');
		controller.dispose();
		await running;
		const list = await store.list();
		assert.strictEqual(list.length, 1);
		assert.strictEqual(list[0].title, 'a long task');
	});

	test('nothing is saved when the setting is off, there is no store, or the workspace is not trusted; nothing is listed either', async () => {
		for (const options of [{ enabled: false }, { withStore: false }, { trusted: false }] as Options[]) {
			const { controller, panel, memory } = rig([[{ text: 'ok' }]], options);
			await send(controller, 'a question');
			await controller.handle({ type: 'history_show' });
			assert.deepStrictEqual([...memory.files.keys()], [], JSON.stringify(options));
			assert.deepStrictEqual(panel.last().history, { entries: [], enabled: false }, JSON.stringify(options));
		}
	});

	test('turned off later: saved conversations stay and are not listed until it is turned on again', async () => {
		const { controller, panel, memory, live } = rig([[{ text: 'ok' }]]);
		await send(controller, 'a question');
		assert.strictEqual(saved(memory).length, 1);
		live.enabled = false;
		await controller.handle({ type: 'history_show' });
		assert.deepStrictEqual(panel.last().history?.entries, []);
		assert.strictEqual(saved(memory).length, 1);
		live.enabled = true;
		await controller.refresh();
		assert.strictEqual(panel.last().history?.entries.length, 1);
	});

	test('the content of a secret-looking file is not saved, but the live conversation still has it for the assistant', async () => {
		const { controller, panel, memory, shared } = rig([[read('.env')], [{ text: 'It holds a token.' }], [{ text: 'Same token.' }]]);
		const running = send(controller, 'Show .env');
		const pending = (await until(() => panel.last()?.pending, 'the request')) as Extract<PendingRequest, { kind: 'approval' }>;
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		const onDisk = everythingOnDisk(memory);
		assert.ok(!onDisk.includes('SECRET-12345') && !onDisk.includes('API_TOKEN'), 'the secret is nowhere on disk');
		assert.ok(onDisk.includes(SECRET_NOTE));
		await send(controller, 'And again?');
		assert.ok(JSON.stringify(shared.requests[2].messages).includes('SECRET-12345'), 'the model still sees it in this conversation');
	});

	test('no API key is in anything that is saved', async () => {
		const { controller, memory } = rig([[{ text: 'ok' }]]);
		await send(controller, 'hello');
		assert.ok(!everythingOnDisk(memory).includes('sk-test-1'));
	});

	test('a failed write does not break the conversation, and the next reply saves again', async () => {
		const { controller, memory, store, panel } = rig([[{ text: 'one' }], [{ text: 'two' }]]);
		memory.failWrites = true;
		await send(controller, 'first');
		assert.deepStrictEqual(said(panel.last()), ['user: first', 'assistant: one']);
		memory.failWrites = false;
		await send(controller, 'second');
		assert.strictEqual((await store.list())[0].messages, 4);
	});
});

suite('ChatController history: the list and restoring', () => {
	const two = async () => {
		const r = rig([[{ text: 'answer one' }], [{ text: 'answer two' }], [{ text: 'continued' }]]);
		await send(r.controller, 'topic one');
		await r.controller.handle({ type: 'new_chat' });
		await send(r.controller, 'topic two');
		return r;
	};

	test('a new controller restores the most recently updated valid conversation', async () => {
		const original = await two();
		const restored = rig([{ text: 'unused' }]);
		const controller = new ChatController({
			panel: restored.panel,
			keys: new KeyStore(new FakeSecrets()),
			settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
			editor: new FakeEditor(), setup: new FakeSetup(),
			newId: () => 'restored', now: () => 999_000,
			tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))), systemPrompt: TOOL_SYSTEM_PROMPT,
			history: { store: original.store, enabled: () => true, trusted: () => true, restoreLatest: true },
			resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: original.shared, apiKey: 'sk-test-1' }),
		});
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual(said(restored.panel.last()), ['user: topic two', 'assistant: answer two']);
	});

	test('initialization with empty history does not create an index', async () => {
		const { controller, memory } = rig([]);
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual([...memory.files.keys()], []);
	});

	test('History shows the saved conversations, most recent first, and closes again', async () => {
		const { controller, panel } = await two();
		await controller.handle({ type: 'history_show' });
		const entries = panel.last().history?.entries ?? [];
		assert.deepStrictEqual(entries.map((e) => [e.title, e.messages]), [['topic two', 2], ['topic one', 2]]);
		assert.strictEqual(panel.last().history?.enabled, true);
		await controller.handle({ type: 'history_hide' });
		assert.strictEqual(panel.last().history, undefined);
	});

	test('the list is still open when the tab is hidden and shown again', async () => {
		const { controller, panel } = await two();
		await controller.handle({ type: 'history_show' });
		await controller.handle({ type: 'ready' });
		assert.strictEqual(panel.last().history?.entries.length, 2);
	});

	test('with nothing saved the list is empty and saving is on', async () => {
		const { controller, panel } = rig([[{ text: 'x' }]]);
		await controller.handle({ type: 'history_show' });
		assert.deepStrictEqual(panel.last().history, { entries: [], enabled: true });
	});

	test('opening a conversation shows it as it was, closes the list, and continuing sends the earlier messages plus the new one and nothing else', async () => {
		const { controller, panel, shared, store } = await two();
		const first = (await store.list()).find((s) => s.title === 'topic one');
		await controller.handle({ type: 'history_show' });
		await controller.handle({ type: 'history_open', id: first?.id ?? '' });
		assert.strictEqual(panel.last().history, undefined);
		assert.deepStrictEqual(said(panel.last()), ['user: topic one', 'assistant: answer one']);
		await send(controller, 'and the next part');
		const request = shared.requests[2];
		assert.deepStrictEqual(request.messages.map((m) => `${m.role}:${'content' in m ? m.content : ''}`), ['user:topic one', 'assistant:answer one', 'user:and the next part']);
		assert.strictEqual(request.system, TOOL_SYSTEM_PROMPT, 'no word about the conversation having been restored');
	});

	test('tool cards come back with the state they ended in, and a card that was waiting shows as cancelled with no request waiting', async () => {
		const { controller, panel, store, memory } = rig([[read('src/app.ts')], [{ text: 'Read it.' }]]);
		await send(controller, 'Read the app');
		const [entry] = await store.list();
		const file = JSON.parse(memory.files.get(`${entry.id}.json`) ?? '{}');
		file.transcript.push({ kind: 'tool', id: 'late', name: 'edit_file', summary: 'Edit a.ts', state: 'waiting' });
		memory.files.set(`${entry.id}.json`, JSON.stringify(file));
		await controller.handle({ type: 'new_chat' });
		await controller.handle({ type: 'history_open', id: entry.id });
		assert.deepStrictEqual(cards(panel.last()), ['Read src/app.ts:done', 'Edit a.ts:cancelled']);
		assert.strictEqual(panel.last().pending, undefined);
	});

	test('the provider and model stay what the user has chosen', async () => {
		const { controller, panel, store } = await two();
		await controller.handle({ type: 'set_model', provider: 'anthropic', model: 'claude-x' });
		const [entry] = await store.list();
		await controller.handle({ type: 'history_open', id: entry.id });
		assert.deepStrictEqual([panel.last().provider, panel.last().model], ['anthropic', 'claude-x']);
	});

	test('opening does not change the order of the list', async () => {
		const { controller, panel, store } = await two();
		const older = (await store.list()).find((s) => s.title === 'topic one');
		await controller.handle({ type: 'history_open', id: older?.id ?? '' });
		await controller.handle({ type: 'new_chat' });
		await controller.handle({ type: 'history_show' });
		assert.deepStrictEqual((panel.last().history?.entries ?? []).map((e) => e.title), ['topic two', 'topic one']);
	});

	test('nothing is opened or deleted while a reply is running', async () => {
		const { controller, panel, store } = rig([[{ text: 'one' }], [{ text: 'partial ' }, { waitForAbort: true }]]);
		await send(controller, 'first');
		await controller.handle({ type: 'new_chat' });
		const [entry] = await store.list();
		const running = send(controller, 'second');
		await until(() => partialSeen(panel), 'the partial reply');
		await controller.handle({ type: 'history_open', id: entry.id });
		await controller.handle({ type: 'history_delete', id: entry.id });
		await controller.handle({ type: 'history_delete_all' });
		assert.deepStrictEqual(said(panel.last())[0], 'user: second');
		assert.strictEqual((await store.list()).length, 1);
		await controller.handle({ type: 'stop' });
		await running;
	});

	test('a damaged file is not opened and the reason is shown in the list, while the others are listed', async () => {
		const { controller, panel, memory, store } = await two();
		memory.files.set('broken.json', '{ nope');
		memory.files.set('wizard.json', JSON.stringify({ version: 1, id: 'wizard', title: 'x', createdAt: 1, updatedAt: 5, history: [{ id: 'a', role: 'wizard', content: 'hi' }], transcript: [] }));
		await controller.handle({ type: 'history_show' });
		await controller.handle({ type: 'history_open', id: 'wizard' });
		assert.match(panel.last().history?.error ?? '', /Could not open that conversation: a history message has an unknown role/);
		assert.strictEqual((panel.last().history?.entries ?? []).length, 2, 'the good ones are still listed');
		assert.strictEqual((await store.list()).length, 2);
		await controller.handle({ type: 'history_open', id: 'missing' });
		assert.match(panel.last().history?.error ?? '', /missing or too large/);
		await controller.handle({ type: 'history_open', id: '../../etc/passwd' });
		assert.match(panel.last().history?.error ?? '', /id is not valid/);
		await controller.handle({ type: 'history_hide' });
		assert.strictEqual(panel.last().history, undefined);
	});

	test('delete removes one conversation, delete all removes them all', async () => {
		const { controller, panel, store } = await two();
		const [newest] = await store.list();
		await controller.handle({ type: 'history_show' });
		await controller.handle({ type: 'history_delete', id: newest.id });
		assert.deepStrictEqual((panel.last().history?.entries ?? []).map((e) => e.title), ['topic one']);
		await controller.handle({ type: 'history_delete_all' });
		assert.deepStrictEqual(panel.last().history?.entries, []);
		assert.deepStrictEqual(await store.list(), []);
	});

	test('deleting the conversation that is open leaves the tab as it is, and it is saved again only after the user goes on', async () => {
		const { controller, panel, store } = rig([[{ text: 'one' }], [{ text: 'two' }]]);
		await send(controller, 'keep talking');
		const [entry] = await store.list();
		await controller.handle({ type: 'history_show' });
		await controller.handle({ type: 'history_delete', id: entry.id });
		assert.deepStrictEqual(said(panel.last()), ['user: keep talking', 'assistant: one']);
		await controller.handle({ type: 'new_chat' });
		assert.deepStrictEqual(await store.list(), [], 'leaving a deleted conversation does not save it again');
		await send(controller, 'a new one');
		assert.strictEqual((await store.list()).length, 1);
	});

	test('sending a message closes the list', async () => {
		const { controller, panel } = rig([[{ text: 'ok' }]]);
		await controller.handle({ type: 'history_show' });
		const running = send(controller, 'hello');
		await running;
		assert.strictEqual(panel.last().history, undefined);
	});

	test('restoring a conversation does not bring back an auto-approve pause or any pending request', async () => {
		const { controller, panel, store } = await two();
		await controller.handle({ type: 'auto_approve', paused: true });
		const [entry] = await store.list();
		await controller.handle({ type: 'history_open', id: entry.id });
		assert.strictEqual(panel.last().pending, undefined);
	});
});
