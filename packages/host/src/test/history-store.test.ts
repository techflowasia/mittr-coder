import * as assert from 'assert';
import type { HistoryMessage, TranscriptItem } from '@mittr/protocol';
import {
	CONVERSATION_SIZE_LIMIT,
	ConversationStore,
	MAX_CONVERSATIONS,
	RESULT_SAVE_LIMIT,
	SECRET_NOTE,
	messageCount,
	parseConversation,
	prepareForSave,
	titleOf,
	trimToLimit,
	type StoredConversation,
} from '../history-store';
import { MemoryFiles } from './fakes';

const user = (id: string, content: string): HistoryMessage => ({ id, role: 'user', content });
const assistant = (id: string, content: string, toolCalls?: Array<{ id: string; name: string; input: unknown }>): HistoryMessage => ({ id, role: 'assistant', content, ...(toolCalls ? { toolCalls } : {}) });
const result = (id: string, callId: string, content: string, ok = true): HistoryMessage => ({ id, role: 'tool', callId, ok, content });
const said = (id: string, role: 'user' | 'assistant', content: string): TranscriptItem => ({ kind: 'message', message: { id, role, content } });

const simple = (id = 'c1', updatedAt = 1000): StoredConversation =>
	prepareForSave({ id, createdAt: 1, updatedAt, history: [user('u1', 'Hi'), assistant('a1', 'Hello')], transcript: [said('u1', 'user', 'Hi'), said('a1', 'assistant', 'Hello')], secretCalls: new Set() });

suite('saving a conversation: what is left out', () => {
	const history: HistoryMessage[] = [
		user('u1', 'Show .env and run the tests'),
		assistant('a1', '', [{ id: 'k1', name: 'read_file', input: { path: '.env' } }, { id: 'k2', name: 'run_command', input: { command: 'npm test' } }]),
		result('r1', 'k1', 'API_TOKEN=SECRET-12345\nOTHER=abc'),
		result('r2', 'k2', 'x'.repeat(20_000)),
		assistant('a2', 'Done'),
	];
	const transcript: TranscriptItem[] = [said('u1', 'user', 'Show .env and run the tests'), { kind: 'tool', id: 'k1', name: 'read_file', summary: 'Read .env', state: 'done' }, said('a2', 'assistant', 'Done')];

	test('the content of a secret-looking file is replaced by a note and cannot be found in the saved data', () => {
		const saved = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history, transcript, secretCalls: new Set(['k1']) });
		const first = saved.history[2];
		assert.ok(first.role === 'tool' && first.content === SECRET_NOTE && first.ok === true && first.callId === 'k1');
		const everything = JSON.stringify(saved);
		assert.ok(!everything.includes('SECRET-12345') && !everything.includes('OTHER=abc'));
	});

	test('a long result is cut to 4,000 characters and says how many were cut', () => {
		const saved = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history, transcript, secretCalls: new Set(['k1']) });
		const second = saved.history[3];
		assert.ok(second.role === 'tool');
		assert.strictEqual(second.content, `${'x'.repeat(RESULT_SAVE_LIMIT)}\n[16000 characters were cut when saved.]`);
	});

	test('a short result is kept as it is, and one of exactly 4,000 characters is not cut', () => {
		const saved = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history: [user('u', 'x'), assistant('a', '', [{ id: 'k', name: 'read_file', input: {} }]), result('r', 'k', 'y'.repeat(RESULT_SAVE_LIMIT)), assistant('a2', 'ok')], transcript, secretCalls: new Set() });
		const r = saved.history[2];
		assert.ok(r.role === 'tool' && r.content === 'y'.repeat(RESULT_SAVE_LIMIT));
		const short = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history: [user('u', 'x'), assistant('a', '', [{ id: 'k', name: 'read_file', input: {} }]), result('r', 'k', 'small'), assistant('a2', 'ok')], transcript, secretCalls: new Set() });
		assert.ok(short.history[2].role === 'tool' && short.history[2].content === 'small');
	});

	test('saving again what came back from a saved conversation does not cut or note a second time', () => {
		const once = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history, transcript, secretCalls: new Set(['k1']) });
		const twice = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 3, history: once.history, transcript: once.transcript, secretCalls: new Set() });
		assert.deepStrictEqual(twice.history, once.history);
	});

	test('the live conversation is not changed by saving it', () => {
		const copy = JSON.parse(JSON.stringify(history));
		prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history, transcript, secretCalls: new Set(['k1']) });
		assert.deepStrictEqual(history, copy);
	});

	test('cards that were running or waiting are saved as cancelled, the others as they are', () => {
		const saved = prepareForSave({
			id: 'c1', createdAt: 1, updatedAt: 2, history: [user('u', 'x')],
			transcript: [
				said('u', 'user', 'x'),
				{ kind: 'tool', id: 'a', name: 'edit_file', summary: 'Edit a', state: 'waiting' },
				{ kind: 'tool', id: 'b', name: 'run_command', summary: 'Run b', state: 'running' },
				{ kind: 'tool', id: 'c', name: 'edit_file', summary: 'Edit c', state: 'done', auto: true },
				{ kind: 'tool', id: 'd', name: 'edit_file', summary: 'Edit d', state: 'declined', detail: 'no' },
			],
			secretCalls: new Set(),
		});
		assert.deepStrictEqual(saved.transcript.slice(1).map((i) => (i.kind === 'tool' ? [i.id, i.state] : null)), [['a', 'cancelled'], ['b', 'cancelled'], ['c', 'done'], ['d', 'declined']]);
		assert.strictEqual(saved.transcript[3].kind === 'tool' && saved.transcript[3].auto, true);
	});

	test('nothing about keys is in a saved conversation: only the history and the transcript are saved', () => {
		const saved = prepareForSave({ id: 'c1', createdAt: 1, updatedAt: 2, history, transcript, secretCalls: new Set() });
		assert.deepStrictEqual(Object.keys(saved).sort(), ['createdAt', 'history', 'id', 'title', 'transcript', 'updatedAt', 'version']);
	});
});

suite('titles', () => {
	test('the title is the first user message on one line, cut to 60 characters', () => {
		const t = [said('u', 'user', 'Fix the failing test in\ncalc.js and tell me why it failed, in detail please, thanks a lot')];
		assert.strictEqual(titleOf(t), 'Fix the failing test in calc.js and tell me why it failed, i');
		assert.strictEqual(titleOf(t).length, 60);
	});
	test('a short message is the title as it is, extra spaces joined', () => {
		assert.strictEqual(titleOf([said('u', 'user', '  hello \t  world  ')]), 'hello world');
	});
	test('with no user message there is a plain title, and an assistant message is never the title', () => {
		assert.strictEqual(titleOf([]), 'Conversation');
		assert.strictEqual(titleOf([said('a', 'assistant', 'hi')]), 'Conversation');
	});
	test('a kept title is used even when the first message was trimmed away', () => {
		const saved = prepareForSave({ id: 'c1', title: 'The first question', createdAt: 1, updatedAt: 2, history: [user('u2', 'later')], transcript: [said('u2', 'user', 'later')], secretCalls: new Set() });
		assert.strictEqual(saved.title, 'The first question');
	});
});

suite('trimming to the size limit', () => {
	const turn = (n: number, size: number): { history: HistoryMessage[]; transcript: TranscriptItem[] } => ({
		history: [user(`u${n}`, `question ${n}`), assistant(`a${n}`, '', [{ id: `k${n}`, name: 'read_file', input: {} }]), result(`r${n}`, `k${n}`, 'y'.repeat(size)), assistant(`b${n}`, `answer ${n}`)],
		transcript: [said(`u${n}`, 'user', `question ${n}`), { kind: 'tool', id: `k${n}`, name: 'read_file', summary: `Read ${n}`, state: 'done' }, said(`b${n}`, 'assistant', `answer ${n}`)],
	});
	const build = (sizes: number[]): StoredConversation => {
		const turns = sizes.map((s, i) => turn(i + 1, s));
		return { version: 1, id: 'c1', title: 't', createdAt: 1, updatedAt: 2, history: turns.flatMap((t) => t.history), transcript: turns.flatMap((t) => t.transcript) };
	};

	test('a conversation under the limit is left as it is', () => {
		const c = build([100, 100, 100]);
		assert.deepStrictEqual(trimToLimit(c), c);
	});

	test('over the limit the oldest whole turns go, from the history and the transcript together', () => {
		const c = build([400_000, 400_000, 400_000, 100]);
		const t = trimToLimit(c);
		assert.ok(JSON.stringify(t.history).length + JSON.stringify(t.transcript).length <= CONVERSATION_SIZE_LIMIT);
		assert.strictEqual(t.history[0].role, 'user');
		assert.strictEqual(t.history[0].role === 'user' && t.history[0].content, 'question 2');
		assert.strictEqual(t.transcript[0].kind === 'message' && t.transcript[0].message.content, 'question 2');
		assert.deepStrictEqual(t.history.map((m) => m.id), ['u2', 'a2', 'r2', 'b2', 'u3', 'a3', 'r3', 'b3', 'u4', 'a4', 'r4', 'b4']);
	});

	test('no tool call is left without its result after trimming', () => {
		const t = trimToLimit(build([450_000, 450_000, 450_000]));
		const calls = t.history.flatMap((m) => (m.role === 'assistant' ? (m.toolCalls ?? []).map((c) => c.id) : []));
		const answered = t.history.flatMap((m) => (m.role === 'tool' ? [m.callId] : []));
		assert.deepStrictEqual(calls, answered);
	});

	test('the newest turn is always kept, even when it alone is over the limit', () => {
		const t = trimToLimit(build([100, CONVERSATION_SIZE_LIMIT + 5_000]));
		assert.deepStrictEqual(t.history.map((m) => m.id), ['u2', 'a2', 'r2', 'b2']);
	});

	test('a turn with several tool calls is dropped whole', () => {
		const first: HistoryMessage[] = [user('u1', 'q'), assistant('a1', '', [{ id: 'k1', name: 'x', input: {} }, { id: 'k2', name: 'y', input: {} }]), result('r1', 'k1', 'z'.repeat(700_000)), result('r2', 'k2', 'w'.repeat(400_000)), assistant('b1', 'done')];
		const second: HistoryMessage[] = [user('u2', 'q2'), assistant('b2', 'ok')];
		const t = trimToLimit({ version: 1, id: 'c', title: 't', createdAt: 1, updatedAt: 2, history: [...first, ...second], transcript: [said('u1', 'user', 'q'), said('b1', 'assistant', 'done'), said('u2', 'user', 'q2'), said('b2', 'assistant', 'ok')] });
		assert.deepStrictEqual(t.history.map((m) => m.id), ['u2', 'b2']);
	});
});

suite('reading a saved conversation is checked', () => {
	const good = (): Record<string, unknown> => JSON.parse(JSON.stringify(simple()));
	const refused = (raw: unknown): string => {
		const r = parseConversation(raw);
		assert.strictEqual(r.ok, false, String(JSON.stringify(raw)).slice(0, 120));
		return r.ok ? '' : r.reason;
	};

	test('a valid conversation comes back as it was saved, including tool calls, results, cards, and attachments', () => {
		const saved = prepareForSave({
			id: 'c-1_a', createdAt: 5, updatedAt: 9,
			history: [user('u1', 'go'), assistant('a1', 'looking', [{ id: 'k1', name: 'read_file', input: { path: 'a.ts' } }]), result('r1', 'k1', 'text'), assistant('a2', 'done')],
			transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'go' }, attachments: [{ kind: 'file', path: 'a.ts', truncated: false }, { kind: 'selection', path: 'b.ts', startLine: 1, endLine: 3, truncated: true }] }, { kind: 'tool', id: 'k1', name: 'read_file', summary: 'Read a.ts', state: 'done', auto: true }, { kind: 'notice', id: 'n', text: 'note' }, { kind: 'error', id: 'e', text: 'oops' }, said('a2', 'assistant', 'done')],
			secretCalls: new Set(),
		});
		const r = parseConversation(JSON.parse(JSON.stringify(saved)));
		assert.deepStrictEqual(r.ok && r.value, saved);
	});

	test('not an object, or an unknown version, is refused', () => {
		for (const raw of [null, 5, 'x', [], undefined]) {
			refused(raw);
		}
		assert.match(refused({ ...good(), version: 2 }), /different version/);
		assert.match(refused({ ...good(), version: undefined }), /different version/);
	});

	test('an id that could name another file is refused', () => {
		for (const id of ['../x', 'a/b', 'a\\b', '..', '', ' ', 'index', 'x'.repeat(65), 'a.json', 5, null]) {
			assert.match(refused({ ...good(), id }), /id is not valid/, String(id));
		}
	});

	test('the title and the times must be of the right type and size', () => {
		refused({ ...good(), title: 5 });
		refused({ ...good(), title: 'x'.repeat(201) });
		refused({ ...good(), createdAt: '1' });
		refused({ ...good(), updatedAt: NaN });
		refused({ ...good(), updatedAt: Infinity });
	});

	test('a history that is not a list, or is too long, is refused', () => {
		refused({ ...good(), history: 'x' });
		refused({ ...good(), history: Array.from({ length: 5_001 }, (_, i) => user(`u${i}`, 'x')) });
	});

	test('a message with an unknown role, no content, or an oversized field is refused', () => {
		refused({ ...good(), history: [{ id: 'x', role: 'system', content: 'hi' }] });
		refused({ ...good(), history: [{ id: 'x', role: 'user' }] });
		refused({ ...good(), history: [{ id: 'x', role: 'user', content: 5 }] });
		refused({ ...good(), history: [{ id: 'x'.repeat(501), role: 'user', content: 'hi' }] });
		refused({ ...good(), history: [{ id: 'x', role: 'user', content: 'y'.repeat(500_001) }] });
		refused({ ...good(), history: ['text'] });
	});

	test('a tool call without a result, and a result without a call, are refused', () => {
		const call = assistant('a', '', [{ id: 'k', name: 'read_file', input: {} }]);
		assert.match(refused({ ...good(), history: [user('u', 'x'), call] }), /no result/);
		assert.match(refused({ ...good(), history: [user('u', 'x'), call, user('u2', 'again')] }), /no result/);
		assert.match(refused({ ...good(), history: [user('u', 'x'), result('r', 'k', 'text')] }), /does not answer/);
		assert.match(refused({ ...good(), history: [user('u', 'x'), call, result('r', 'k', 't'), result('r2', 'k', 't')] }), /does not answer/);
		assert.match(refused({ ...good(), history: [user('u', 'x'), assistant('a', '', [{ id: 'k', name: 'x', input: {} }, { id: 'k', name: 'x', input: {} }])] }), /malformed/);
	});

	test('malformed tool calls and results are refused', () => {
		refused({ ...good(), history: [{ id: 'a', role: 'assistant', content: '', toolCalls: 'x' }] });
		refused({ ...good(), history: [{ id: 'a', role: 'user', content: '', toolCalls: [{ id: 'k', name: 'x', input: {} }] }] });
		refused({ ...good(), history: [{ id: 'a', role: 'assistant', content: '', toolCalls: [{ id: '', name: 'x', input: {} }] }] });
		refused({ ...good(), history: [{ id: 'a', role: 'assistant', content: '', toolCalls: [{ id: 'k', name: 5, input: {} }] }] });
		refused({ ...good(), history: [{ id: 'a', role: 'assistant', content: '', toolCalls: [{ id: 'k', name: 'x', input: 'y'.repeat(100_001) }] }] });
		refused({ ...good(), history: [{ id: 'r', role: 'tool', callId: 'k', ok: 'yes', content: 'x' }] });
	});

	test('a transcript with an unknown kind, an unknown card state, or oversized text is refused', () => {
		refused({ ...good(), transcript: [{ kind: 'script', id: 'x' }] });
		refused({ ...good(), transcript: [{ kind: 'tool', id: 'x', name: 'n', summary: 's', state: 'exploded' }] });
		refused({ ...good(), transcript: [{ kind: 'message', message: { id: 'x', role: 'tool', content: 'c' } }] });
		refused({ ...good(), transcript: [{ kind: 'notice', id: 'x', text: 'y'.repeat(500_001) }] });
		refused({ ...good(), transcript: 'x' });
		refused({ ...good(), transcript: [null] });
	});

	test('bad attachments and an oversized detail are dropped, not trusted, and do not refuse the conversation', () => {
		const r = parseConversation({ ...good(), transcript: [{ kind: 'message', message: { id: 'u', role: 'user', content: 'x' }, attachments: [{ kind: 'file', path: 5 }] }, { kind: 'tool', id: 'k', name: 'n', summary: 's', state: 'failed', detail: 'd'.repeat(600) }] });
		assert.ok(r.ok);
		assert.ok(r.ok && r.value.transcript[0].kind === 'message' && !('attachments' in r.value.transcript[0]));
		assert.ok(r.ok && r.value.transcript[1].kind === 'tool' && !('detail' in r.value.transcript[1]));
	});

	test('a skill chip is kept with its name, and one with no name or an unknown kind is dropped', () => {
		const attachments = [{ kind: 'skill', path: 'alpha', truncated: true }];
		const r = parseConversation({ ...good(), transcript: [{ kind: 'message', message: { id: 'u', role: 'user', content: 'x' }, attachments }] });
		assert.ok(r.ok);
		const item = r.ok ? r.value.transcript[0] : undefined;
		assert.deepStrictEqual(item && item.kind === 'message' && item.attachments, attachments);
		const bad = parseConversation({ ...good(), transcript: [{ kind: 'message', message: { id: 'u', role: 'user', content: 'x' }, attachments: [{ kind: 'skill' }] }] });
		assert.ok(bad.ok && bad.value.transcript[0].kind === 'message' && !('attachments' in bad.value.transcript[0]));
		const unknown = parseConversation({ ...good(), transcript: [{ kind: 'message', message: { id: 'u', role: 'user', content: 'x' }, attachments: [{ kind: 'script', path: 'alpha' }] }] });
		assert.ok(unknown.ok && unknown.value.transcript[0].kind === 'message' && !('attachments' in unknown.value.transcript[0]));
	});

	test('fields that are not part of the format are not carried over', () => {
		const r = parseConversation({ ...good(), extra: 'x', history: [{ id: 'u', role: 'user', content: 'x', admin: true }] });
		assert.ok(r.ok);
		assert.deepStrictEqual(r.ok && Object.keys(r.value).sort(), ['createdAt', 'history', 'id', 'title', 'transcript', 'updatedAt', 'version']);
		assert.deepStrictEqual(r.ok && Object.keys(r.value.history[0]).sort(), ['content', 'id', 'role']);
	});
});

suite('ConversationStore', () => {
	const rig = () => {
		const files = new MemoryFiles();
		return { files, store: new ConversationStore(files) };
	};

	test('a saved conversation is listed and loads back as it was', async () => {
		const { store } = rig();
		const c = simple('c1', 1000);
		await store.save(c);
		assert.deepStrictEqual(await store.list(), [{ id: 'c1', title: 'Hi', updatedAt: 1000, messages: 2 }]);
		const loaded = await store.load('c1');
		assert.deepStrictEqual(loaded.ok && loaded.value, c);
	});

	test('the list shows the most recently updated first', async () => {
		const { store } = rig();
		await store.save(simple('a', 100));
		await store.save(simple('c', 300));
		await store.save(simple('b', 200));
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['c', 'b', 'a']);
	});

	test('saving a conversation again replaces its copy and does not count twice', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		await store.save(simple('a', 200));
		const list = await store.list();
		assert.deepStrictEqual(list.map((s) => [s.id, s.updatedAt]), [['a', 200]]);
		assert.strictEqual([...files.files.keys()].filter((n) => n !== 'index.json').length, 1);
	});

	test('the 51st conversation deletes the one updated longest ago, file and entry, and 50 remain', async () => {
		const { store, files } = rig();
		for (let i = 1; i <= MAX_CONVERSATIONS; i++) {
			await store.save(simple(`c${i}`, i * 10));
		}
		await store.save(simple('newest', 10_000));
		const list = await store.list();
		assert.strictEqual(list.length, MAX_CONVERSATIONS);
		assert.ok(!list.some((s) => s.id === 'c1'));
		assert.strictEqual(list[0].id, 'newest');
		assert.ok(!files.files.has('c1.json'));
		assert.ok(files.files.has('c2.json'));
	});

	test('a damaged file is skipped by load and rebuild, and the others are still listed', async () => {
		const { store, files } = rig();
		await store.save(simple('good1', 100));
		await store.save(simple('good2', 200));
		files.files.set('bad.json', '{ not json');
		files.files.delete('index.json');
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['good2', 'good1']);
		const bad = await store.load('bad');
		assert.ok(!bad.ok);
		assert.ok(files.files.has('bad.json'), 'a file that is not ours is not deleted');
	});

	test('a file of the wrong shape is not opened, and the reason is given', async () => {
		const { store, files } = rig();
		files.files.set('odd.json', JSON.stringify({ ...simple('odd'), history: [{ id: 'x', role: 'wizard', content: 'hi' }] }));
		const r = await store.load('odd');
		assert.ok(!r.ok && /unknown role/.test(r.reason));
	});

	test('a file from a newer version is not listed and is left untouched', async () => {
		const { store, files } = rig();
		const newer = JSON.stringify({ ...simple('future'), version: 2 });
		files.files.set('future.json', newer);
		await store.save(simple('now', 100));
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['now']);
		assert.strictEqual(files.files.get('future.json'), newer);
	});

	test('an index from a newer version is read around and never rewritten', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		const foreign = JSON.stringify({ version: 9, whatever: true });
		files.files.set('index.json', foreign);
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['a']);
		await store.save(simple('b', 200));
		assert.strictEqual(files.files.get('index.json'), foreign);
	});

	test('a lost or damaged index is rebuilt from the files and written again', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		await store.save(simple('b', 200));
		files.files.delete('index.json');
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['b', 'a']);
		assert.ok(files.files.has('index.json'));
		files.files.set('index.json', 'garbage');
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['b', 'a']);
		files.files.set('index.json', JSON.stringify({ version: 1, items: [{ id: '../x', title: 't', updatedAt: 1, messages: 1 }, { id: 'ghost', title: 't', updatedAt: 1, messages: 1 }, 'x'] }));
		assert.deepStrictEqual((await store.list()).map((s) => s.id), [], 'entries that are invalid, or whose file is gone, are dropped');
	});

	test('deleting one removes its file and its entry and nothing else', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		await store.save(simple('b', 200));
		await store.delete('a');
		assert.deepStrictEqual((await store.list()).map((s) => s.id), ['b']);
		assert.ok(!files.files.has('a.json'));
	});

	test('deleting with an id that is not valid does nothing, even if it looks like a path', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		files.files.set('../outside.json', 'keep');
		await store.delete('../outside');
		await store.delete('index');
		assert.ok(files.files.has('../outside.json') && files.files.has('index.json'));
	});

	test('delete all removes every conversation and the index, including files the index did not know, and nothing else', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		await store.save(simple('b', 200));
		files.files.set('stray.json', '{}');
		files.files.set('notes.txt', 'mine');
		await store.deleteAll();
		assert.deepStrictEqual([...files.files.keys()], ['notes.txt']);
		assert.deepStrictEqual(await store.list(), []);
	});

	test('loading an id that is not valid, a missing one, or one that is too large is reported, never thrown', async () => {
		const { store, files } = rig();
		assert.ok(!(await store.load('../x')).ok);
		assert.ok(!(await store.load('missing')).ok);
		files.files.set('huge.json', 'x'.repeat(3_000_001));
		assert.ok(!(await store.load('huge')).ok);
	});

	test('a failed write leaves the old copy and reports the failure; the next save works', async () => {
		const { store, files } = rig();
		await store.save(simple('a', 100));
		const before = files.files.get('a.json');
		files.failWrites = true;
		await assert.rejects(store.save(simple('a', 200)), /disk full/);
		assert.strictEqual(files.files.get('a.json'), before);
		files.failWrites = false;
		await store.save(simple('a', 300));
		assert.deepStrictEqual((await store.list()).map((s) => s.updatedAt), [300]);
	});

	test('saving refuses an id that is not valid', async () => {
		const { store } = rig();
		await assert.rejects(store.save({ ...simple('a'), id: '../evil' }), /not valid/);
	});

	test('saves made together run one after another and none is lost', async () => {
		const { store } = rig();
		await Promise.all(Array.from({ length: 10 }, (_, i) => store.save(simple(`c${i}`, i))));
		assert.strictEqual((await store.list()).length, 10);
	});

	test('the message count in the list counts user and assistant messages, not tool results', () => {
		assert.strictEqual(messageCount([user('u', 'x'), assistant('a', '', [{ id: 'k', name: 'x', input: {} }]), result('r', 'k', 'y'), assistant('b', 'z')]), 3);
	});
});
