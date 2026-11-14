import * as assert from 'node:assert';
import { test } from 'node:test';
import type { LLMChunk } from '../provider';
import { FileSystemError } from '../errors';
import { CollectingEventSink, FakeFileSystem, FakeProvider, mockFetch } from './index';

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
