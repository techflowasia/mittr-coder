import * as assert from 'node:assert';
import { test } from 'node:test';
import type { LLMChunk } from '../provider';
import { FileSystemError } from '../errors';
import { CollectingEventSink, FakeApproval, FakeFileSystem, FakeProvider, FakeQuestions, FakeTerminal, mockFetch } from './index';

async function collect(iter: AsyncIterable<LLMChunk>): Promise<LLMChunk[]> {
	const out: LLMChunk[] = [];
	for await (const c of iter) {
		out.push(c);
	}
	return out;
}

test('FakeProvider emits scripted chunks then done and records the request', async () => {
	const provider = new FakeProvider([{ text: 'Hel' }, { text: 'lo' }]);
	const chunks = await collect(provider.stream({ model: 'm', messages: [] }, new AbortController().signal));
	assert.deepStrictEqual(chunks, [
		{ type: 'text', text: 'Hel' },
		{ type: 'text', text: 'lo' },
		{ type: 'done' },
	]);
	assert.strictEqual(provider.requests.length, 1);
	assert.strictEqual(provider.requests[0].model, 'm');
});

test('FakeProvider stops with an abort error when aborted', async () => {
	const provider = new FakeProvider([{ text: 'Hel' }, { waitForAbort: true }]);
	const controller = new AbortController();
	const seen: LLMChunk[] = [];
	await assert.rejects(async () => {
		for await (const c of provider.stream({ model: 'm', messages: [] }, controller.signal)) {
			seen.push(c);
			controller.abort();
		}
	}, (e: Error) => e.name === 'AbortError');
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'Hel' }]);
});

test('FakeProvider scripts tool calls with default ids and records the tools it was offered', async () => {
	const provider = new FakeProvider([[{ text: 'Let me look' }, { toolCall: { name: 'read_file', input: { path: 'a.ts' } } }, { toolCall: { name: 'list_files', id: 'x' } }]]);
	const tools = [{ name: 'read_file', description: 'Read', inputSchema: { type: 'object' } }];
	const chunks = await collect(provider.stream({ model: 'm', messages: [], tools }, new AbortController().signal));
	assert.deepStrictEqual(chunks, [
		{ type: 'text', text: 'Let me look' },
		{ type: 'tool_call', call: { id: 'call-1', name: 'read_file', input: { path: 'a.ts' } } },
		{ type: 'tool_call', call: { id: 'x', name: 'list_files', input: undefined } },
		{ type: 'done' },
	]);
	assert.deepStrictEqual(provider.requests[0].tools, tools);
});

test('FakeProvider answers each request with its own scripted reply and fails loudly when they run out', async () => {
	const provider = new FakeProvider([[{ toolCall: { name: 't' } }], [{ text: 'Done' }]]);
	const signal = new AbortController().signal;
	assert.deepStrictEqual((await collect(provider.stream({ model: 'm', messages: [] }, signal))).map((c) => c.type), ['tool_call', 'done']);
	assert.deepStrictEqual((await collect(provider.stream({ model: 'm', messages: [] }, signal))).map((c) => c.type), ['text', 'done']);
	await assert.rejects(collect(provider.stream({ model: 'm', messages: [] }, signal)), /no scripted reply for request 3/);
});

test('a request recorded by FakeProvider is a copy: later changes by the caller do not alter it', async () => {
	const provider = new FakeProvider([{ text: 'x' }]);
	const messages = [{ id: '1', role: 'user' as const, content: 'Hi' }];
	await collect(provider.stream({ model: 'm', messages }, new AbortController().signal));
	messages[0].content = 'changed';
	assert.strictEqual(provider.requests[0].messages[0].role === 'user' && provider.requests[0].messages[0].content, 'Hi');
});

test('CollectingEventSink records events in order', () => {
	const sink = new CollectingEventSink();
	sink.emit({ type: 'message_delta', messageId: '1', text: 'a' });
	sink.emit({ type: 'done', reason: 'completed' });
	assert.deepStrictEqual(sink.types(), ['message_delta', 'done:completed']);
});

test('mockFetch streams the given chunks back unchanged and records the call', async () => {
	const { fetch, calls } = mockFetch(['ab', 'cd', 'ef']);
	const res = await fetch('https://x.test/y', { method: 'POST', headers: { 'X-Key': 'k' }, body: '{"a":1}' });
	const reader = res.body!.getReader();
	const parts: string[] = [];
	const decoder = new TextDecoder();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) {
			break;
		}
		parts.push(decoder.decode(value));
	}
	assert.deepStrictEqual(parts, ['ab', 'cd', 'ef']);
	assert.strictEqual(calls[0].url, 'https://x.test/y');
	assert.strictEqual(calls[0].headers['x-key'], 'k');
	assert.deepStrictEqual(calls[0].body, { a: 1 });
});

const noExclude = () => false;

test('FakeFileSystem reads, flags binary and truncated files, and fails for missing files and folders', async () => {
	const fs = new FakeFileSystem({ files: { 'a.txt': 'hello', 'dir/b.txt': 'b', 'img.png': 'PNG' }, binary: ['img.png'] });
	assert.deepStrictEqual(await fs.read('a.txt', { maxBytes: 100 }), { text: 'hello', binary: false, truncated: false });
	assert.deepStrictEqual(await fs.read('a.txt', { maxBytes: 3 }), { text: 'hel', binary: false, truncated: true });
	assert.strictEqual((await fs.read('img.png', { maxBytes: 100 })).binary, true);
	await assert.rejects(fs.read('nope.txt', { maxBytes: 1 }), (e: FileSystemError) => e.code === 'not_found');
	await assert.rejects(fs.read('dir', { maxBytes: 1 }), (e: FileSystemError) => e.code === 'is_a_directory');
	assert.deepStrictEqual(fs.calls.map((c) => c.method), ['read', 'read', 'read', 'read', 'read']);
});

test('FakeFileSystem lists one level with folders marked, hides ignored entries, and rejects bad folders', async () => {
	const fs = new FakeFileSystem({
		files: { 'README.md': '', 'src/a.ts': '', 'src/deep/b.ts': '', 'dist/out.js': '', '.env': 'K=1' },
		gitignore: 'dist/\n',
	});
	const root = (await fs.list('')).sort((a, b) => a.name.localeCompare(b.name));
	assert.deepStrictEqual(root, [
		{ name: '.env', isDirectory: false },
		{ name: 'README.md', isDirectory: false },
		{ name: 'src', isDirectory: true },
	]);
	assert.deepStrictEqual((await fs.list('src')).map((e) => `${e.name}:${e.isDirectory}`).sort(), ['a.ts:false', 'deep:true']);
	await assert.rejects(fs.list('README.md'), (e: FileSystemError) => e.code === 'not_a_directory');
	await assert.rejects(fs.list('missing'), (e: FileSystemError) => e.code === 'not_found');
});

test('FakeFileSystem searches case-insensitively, honors glob, exclude, ignore, and binary, and reports more hits', async () => {
	const fs = new FakeFileSystem({
		files: { 'src/a.ts': 'one\nParseConfig()', 'src/b.js': 'parseconfig', '.env': 'parseConfig=1', 'dist/c.ts': 'parseConfig', 'logo.png': 'parseConfig' },
		binary: ['logo.png'],
		gitignore: 'dist/\n',
	});
	const exclude = (path: string) => path === '.env';
	const all = await fs.search({ query: 'PARSECONFIG', limit: 10, exclude });
	assert.deepStrictEqual(all.hits.map((h) => `${h.path}:${h.line}`), ['src/a.ts:2', 'src/b.js:1']);
	assert.strictEqual(all.moreExist, false);
	assert.deepStrictEqual((await fs.search({ query: 'parseconfig', glob: '*.ts', limit: 10, exclude })).hits.map((h) => h.path), ['src/a.ts']);
	const limited = await fs.search({ query: 'parseconfig', limit: 1, exclude });
	assert.strictEqual(limited.hits.length, 1);
	assert.strictEqual(limited.moreExist, true);
	assert.deepStrictEqual((await fs.search({ query: 'zzz', limit: 5, exclude: noExclude })).hits, []);
});

const approvalRequest = (callId: string) => ({ id: `r-${callId}`, callId, kind: 'secret_read' as const, risk: 'read' as const, summary: 'Read .env', path: '.env' });
const liveSignal = () => new AbortController().signal;

test('FakeApproval answers in order, records the requests, and fails loudly when it runs out', async () => {
	const approval = new FakeApproval(['approve', 'reject']);
	assert.strictEqual(await approval.request(approvalRequest('c1'), liveSignal()), 'approve');
	assert.strictEqual(await approval.request(approvalRequest('c2'), liveSignal()), 'reject');
	assert.deepStrictEqual(approval.requests.map((r) => r.callId), ['c1', 'c2']);
	await assert.rejects(approval.request(approvalRequest('c3'), liveSignal()), /no scripted answer for request 3/);
});

test('FakeApproval can answer only after a promise the test controls, and can never answer', async () => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	const approval = new FakeApproval([{ decision: 'approve', after: gate }, 'never']);
	let settled = false;
	const first = approval.request(approvalRequest('c1'), liveSignal()).then((d) => ((settled = true), d));
	await new Promise((resolve) => setTimeout(resolve, 10));
	assert.strictEqual(settled, false);
	release();
	assert.strictEqual(await first, 'approve');
	const never = await Promise.race([approval.request(approvalRequest('c2'), liveSignal()), new Promise<string>((resolve) => setTimeout(() => resolve('PENDING'), 30))]);
	assert.strictEqual(never, 'PENDING');
});

test('FakeQuestions answers with text, declines on null, waits on a gate, and never answers on request', async () => {
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	const questions = new FakeQuestions(['staging', null, { text: 'late', after: gate }, 'never']);
	const ask = (callId: string) => questions.ask({ callId, question: 'Which?', options: [], shortened: false }, liveSignal());
	assert.deepStrictEqual(await ask('c1'), { kind: 'answer', text: 'staging' });
	assert.deepStrictEqual(await ask('c2'), { kind: 'declined' });
	const late = ask('c3');
	release();
	assert.deepStrictEqual(await late, { kind: 'answer', text: 'late' });
	assert.strictEqual(await Promise.race([ask('c4'), new Promise<string>((resolve) => setTimeout(() => resolve('PENDING'), 30))]), 'PENDING');
	assert.deepStrictEqual(questions.questions.map((q) => q.callId), ['c1', 'c2', 'c3', 'c4']);
	await assert.rejects(ask('c5'), /no scripted answer for question 5/);
});

test('FakeFileSystem writes only when the file is still as expected, and creates a new file only when none exists', async () => {
	const fs = new FakeFileSystem({ files: { 'a.txt': 'one', 'dir/b.txt': 'b' } });
	await fs.write('a.txt', 'two', 'one');
	assert.strictEqual(fs.text('a.txt'), 'two');
	await assert.rejects(fs.write('a.txt', 'three', 'one'), (e: FileSystemError) => e.code === 'changed');
	assert.strictEqual(fs.text('a.txt'), 'two');
	await fs.write('new/c.txt', 'c', null);
	assert.strictEqual(fs.text('new/c.txt'), 'c');
	await assert.rejects(fs.write('a.txt', 'x', null), (e: FileSystemError) => e.code === 'changed');
	await assert.rejects(fs.write('dir', 'x', null), (e: FileSystemError) => e.code === 'changed');
	await assert.rejects(fs.write('missing.txt', 'x', 'was here'), (e: FileSystemError) => e.code === 'changed');
	assert.strictEqual(fs.calls.filter((c) => c.method === 'write').length, 6);
});

test('FakeFileSystem can change a file while a write is starting, to model the user editing during the wait', async () => {
	const fs = new FakeFileSystem({ files: { 'a.txt': 'one' } });
	fs.beforeWrite = () => fs.set('a.txt', 'changed by someone');
	await assert.rejects(fs.write('a.txt', 'two', 'one'), (e: FileSystemError) => e.code === 'changed');
	assert.strictEqual(fs.text('a.txt'), 'changed by someone');
});

test('FakeTerminal finishes with a scripted result, records every run with its options, and fills in the usual fields', async () => {
	const terminal = new FakeTerminal([{ output: 'hi', exitCode: 2 }, {}]);
	const signal = new AbortController().signal;
	assert.deepStrictEqual(await terminal.run('echo hi', { timeoutMs: 5000, signal }), { exitCode: 2, output: 'hi', omitted: 0, timedOut: false, cancelled: false });
	assert.deepStrictEqual(await terminal.run('true', { timeoutMs: 1, signal }), { exitCode: 0, output: '', omitted: 0, timedOut: false, cancelled: false });
	assert.deepStrictEqual(terminal.runs.map((r) => [r.command, r.options.timeoutMs]), [['echo hi', 5000], ['true', 1]]);
	await assert.rejects(terminal.run('more', { timeoutMs: 1, signal }), /no scripted step for run 3/);
});

test('FakeTerminal can wait for the stop, never end, or fail to start', async () => {
	const controller = new AbortController();
	const terminal = new FakeTerminal(['wait-for-stop', 'never', { startError: 'no such shell' }]);
	const waiting = terminal.run('sleep 99', { timeoutMs: 1000, signal: controller.signal });
	let done = false;
	void waiting.then(() => (done = true));
	await new Promise((r) => setTimeout(r, 20));
	assert.strictEqual(done, false);
	controller.abort();
	assert.deepStrictEqual(await waiting, { exitCode: null, output: '', omitted: 0, timedOut: false, cancelled: true });
	let ended = false;
	void terminal.run('x', { timeoutMs: 1, signal: new AbortController().signal }).then(() => (ended = true));
	await new Promise((r) => setTimeout(r, 20));
	assert.strictEqual(ended, false);
	await assert.rejects(terminal.run('y', { timeoutMs: 1, signal: new AbortController().signal }), (e: Error) => e.name === 'TerminalError' && e.message === 'no such shell');
});
