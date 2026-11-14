import * as assert from 'node:assert';
import { test } from 'node:test';
import { FileSystemError } from '../errors';
import type { FileSystemPort, SearchResult } from '../ports';
import { FakeFileSystem } from '../testing';
import {
	LIST_MAX_ENTRIES,
	READ_FILE_MAX_CHARS,
	SEARCH_MAX_HITS,
	SEARCH_MAX_LINE_CHARS,
	createReadTools,
} from './read-tools';
import { prepareCall, ToolRegistry, type ToolOutput } from './tool';

async function use(fs: FileSystemPort, name: string, input: unknown): Promise<ToolOutput & { summary: string }> {
	const prepared = prepareCall(new ToolRegistry(createReadTools(fs)), { id: 'c1', name, input });
	return { summary: prepared.summary, ...(await prepared.run({ signal: new AbortController().signal })) };
}

const numbered = (count: number, make = (n: number) => `line ${n}`) => Array.from({ length: count }, (_, i) => make(i + 1)).join('\n');

/* ------------------------------------------------------------------ read_file */

test('read_file returns a whole small file and says which file and lines it shows', async () => {
	const fs = new FakeFileSystem({ files: { 'src/app.ts': numbered(12) + '\n' } });
	const out = await use(fs, 'read_file', { path: 'src/app.ts' });
	assert.strictEqual(out.ok, true);
	assert.strictEqual(out.summary, 'Read src/app.ts');
	assert.strictEqual(out.text.split('\n')[0], 'src/app.ts: lines 1-12 of 12');
	assert.strictEqual(out.text.split('\n').slice(1).join('\n'), numbered(12));
});

test('read_file returns exactly the requested line range', async () => {
	const fs = new FakeFileSystem({ files: { 'big.ts': numbered(120) } });
	const out = await use(fs, 'read_file', { path: 'big.ts', startLine: 10, endLine: 40 });
	assert.strictEqual(out.summary, 'Read big.ts (lines 10-40)');
	const [header, ...body] = out.text.split('\n');
	assert.strictEqual(header, 'big.ts: lines 10-40 of 120');
	assert.deepStrictEqual(body, Array.from({ length: 31 }, (_, i) => `line ${i + 10}`));
});

test('read_file clamps a range that runs past the end and fails when it starts past the end', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': numbered(12) } });
	const clamped = await use(fs, 'read_file', { path: 'a.ts', startLine: 10, endLine: 500 });
	assert.strictEqual(clamped.text.split('\n')[0], 'a.ts: lines 10-12 of 12');
	assert.strictEqual(clamped.text.split('\n').length, 4);
	const beyond = await use(fs, 'read_file', { path: 'a.ts', startLine: 50 });
	assert.strictEqual(beyond.ok, false);
	assert.match(beyond.text, /has only 12 lines/);
});

test('read_file cuts a large file on a line boundary, says it was cut, and says how to read on', async () => {
	const line = 'x'.repeat(99);
	const fs = new FakeFileSystem({ files: { 'huge.ts': numbered(2000, () => line) } });
	const out = await use(fs, 'read_file', { path: 'huge.ts' });
	assert.strictEqual(out.ok, true);
	const lines = out.text.split('\n');
	const shown = lines.slice(1, -1);
	assert.ok(shown.every((l) => l === line), 'only whole lines are returned');
	assert.ok(shown.join('\n').length <= READ_FILE_MAX_CHARS);
	assert.match(lines[0], new RegExp(`^huge\\.ts: lines 1-${shown.length} of 2000$`));
	assert.match(lines[lines.length - 1], new RegExp(`Cut at ${READ_FILE_MAX_CHARS} characters.*startLine: ${shown.length + 1}`));
});

test('read_file cuts inside a single line that is longer than the limit', async () => {
	const fs = new FakeFileSystem({ files: { 'min.js': 'y'.repeat(READ_FILE_MAX_CHARS * 2) } });
	const out = await use(fs, 'read_file', { path: 'min.js' });
	assert.strictEqual(out.ok, true);
	assert.match(out.text, /This line is longer than the limit/);
	assert.ok(out.text.length < READ_FILE_MAX_CHARS + 300);
});

test('read_file reports an empty file, handles Windows line endings, and a missing file or folder', async () => {
	const fs = new FakeFileSystem({ files: { 'empty.txt': '', 'win.txt': 'a\r\nb\r\n', 'dir/x.txt': 'x' } });
	assert.deepStrictEqual(await use(fs, 'read_file', { path: 'empty.txt' }), { summary: 'Read empty.txt', ok: true, text: 'empty.txt is empty.' });
	assert.strictEqual((await use(fs, 'read_file', { path: 'win.txt' })).text, 'win.txt: lines 1-2 of 2\na\nb');
	const missing = await use(fs, 'read_file', { path: 'nope.ts' });
	assert.deepStrictEqual([missing.ok, missing.text], [false, 'Not found: nope.ts']);
	const folder = await use(fs, 'read_file', { path: 'dir' });
	assert.strictEqual(folder.ok, false);
	assert.match(folder.text, /is a folder\. Use list_files/);
});

test('read_file never reads a secret-looking file and says why; the host is not even asked', async () => {
	const fs = new FakeFileSystem({ files: { '.env': 'KEY=1', 'config/.env.production': 'K=2', 'deploy/server.pem': 'PEM', 'src/env.ts': 'ok' } });
	for (const path of ['.env', 'config/.env.production', 'deploy/server.pem', './.env', 'DEPLOY\\server.pem']) {
		const out = await use(fs, 'read_file', { path });
		assert.strictEqual(out.ok, false, path);
		assert.strictEqual(out.code, 'refused', path);
		assert.match(out.text, /excluded because it may contain secrets/);
		assert.ok(!out.text.includes('KEY=1') && !out.text.includes('PEM'));
	}
	assert.deepStrictEqual(fs.calls.filter((c) => c.method === 'read'), [], 'no read reached the file system');
	assert.strictEqual((await use(fs, 'read_file', { path: 'src/env.ts' })).ok, true);
});

test('read_file does not return a binary file', async () => {
	const fs = new FakeFileSystem({ files: { 'logo.png': 'PNG' }, binary: ['logo.png'] });
	const out = await use(fs, 'read_file', { path: 'logo.png' });
	assert.deepStrictEqual([out.ok, out.text], [false, 'logo.png looks like a binary file and cannot be shown as text.']);
});

test('read_file refuses paths outside the workspace before touching the file system', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': '' } });
	for (const [path, reason] of [['../outside.txt', /outside the workspace/], ['/etc/hosts', /relative/], ['C:\\x', /relative/], ['a/../../b', /outside the workspace/]] as const) {
		const out = await use(fs, 'read_file', { path });
		assert.strictEqual(out.ok, false);
		assert.match(out.text, reason);
	}
	assert.deepStrictEqual(fs.calls, []);
});

test('read_file explains what the host reported: outside through a link, or no workspace open', async () => {
	const throwing = (code: 'outside_workspace' | 'no_workspace'): FileSystemPort => ({
		read: async () => { throw new FileSystemError(code, 'internal detail'); },
		list: async () => { throw new FileSystemError(code, 'internal detail'); },
		search: async () => { throw new FileSystemError(code, 'internal detail'); },
		applyEdit: async () => undefined,
	});
	assert.strictEqual((await use(throwing('outside_workspace'), 'read_file', { path: 'link' })).text, 'link is outside the workspace.');
	for (const tool of [['read_file', { path: 'a' }], ['list_files', {}], ['search_files', { query: 'x' }]] as const) {
		assert.strictEqual((await use(throwing('no_workspace'), tool[0], tool[1])).text, 'No workspace is open.');
	}
});

test('read_file rejects bad input with a reason', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'x' } });
	for (const input of [{}, { path: 5 }, { path: 'a.ts', startLine: 0 }, { path: 'a.ts', startLine: 'x' }, { path: 'a.ts', startLine: 5, endLine: 2 }]) {
		const out = await use(fs, 'read_file', input);
		assert.strictEqual(out.ok, false);
		assert.match(out.text, /^Invalid input for read_file: /);
	}
});

/* ------------------------------------------------------------------ list_files */

test('list_files lists the root with folders marked and first, ignored entries hidden, secret names shown', async () => {
	const fs = new FakeFileSystem({
		files: { 'src/a.ts': '', 'README.md': '', 'dist/out.js': '', '.env': 'K=1', 'docs/x.md': '' },
		gitignore: 'dist/\n',
	});
	const out = await use(fs, 'list_files', {});
	assert.strictEqual(out.summary, 'List the workspace root');
	assert.strictEqual(out.text, 'Contents of the workspace root (4 entries):\ndocs/\nsrc/\n.env\nREADME.md');
	assert.ok(!out.text.includes('dist'));
});

test('list_files lists a folder and accepts a call with no input at all', async () => {
	const fs = new FakeFileSystem({ files: { 'src/a.ts': '', 'src/deep/b.ts': '' } });
	assert.strictEqual((await use(fs, 'list_files', { path: 'src' })).text, 'Contents of src (2 entries):\ndeep/\na.ts');
	assert.strictEqual((await use(fs, 'list_files', undefined)).ok, true);
	assert.strictEqual((await use(fs, 'list_files', { path: './src/' })).summary, 'List src');
});

test('list_files caps the entries and says how many more exist', async () => {
	const files = Object.fromEntries(Array.from({ length: LIST_MAX_ENTRIES + 100 }, (_, i) => [`f${String(i).padStart(4, '0')}.txt`, '']));
	const out = await use(new FakeFileSystem({ files }), 'list_files', {});
	const lines = out.text.split('\n');
	assert.strictEqual(lines[0], `Contents of the workspace root (${LIST_MAX_ENTRIES + 100} entries):`);
	assert.strictEqual(lines.length, 1 + LIST_MAX_ENTRIES + 1);
	assert.strictEqual(lines[lines.length - 1], '[100 more entries not shown.]');
});

test('list_files fails for a file or a missing folder and reports an empty root', async () => {
	const fs = new FakeFileSystem({ files: { 'a.txt': '' } });
	const file = await use(fs, 'list_files', { path: 'a.txt' });
	assert.deepStrictEqual([file.ok, /is a file, not a folder/.test(file.text)], [false, true]);
	assert.deepStrictEqual((({ ok, text }) => ({ ok, text }))(await use(fs, 'list_files', { path: 'nope' })), { ok: false, text: 'Not found: nope' });
	assert.strictEqual((await use(new FakeFileSystem({ files: {} }), 'list_files', {})).text, 'the workspace root is empty.');
	assert.match((await use(fs, 'list_files', { path: '../x' })).text, /outside the workspace/);
});

/* ------------------------------------------------------------------ search_files */

test('search_files lists hits with file, line number, and line text, case-insensitively', async () => {
	const fs = new FakeFileSystem({ files: { 'src/a.ts': 'x\ny\nconst parseConfig = 1', 'src/b.ts': '\n'.repeat(7) + 'parseConfig()' } });
	const out = await use(fs, 'search_files', { query: 'parseconfig' });
	assert.strictEqual(out.summary, 'Search for "parseconfig"');
	assert.strictEqual(out.text, '2 matches for "parseconfig":\nsrc/a.ts:3: const parseConfig = 1\nsrc/b.ts:8: parseConfig()');
});

test('search_files can be limited by a glob', async () => {
	const fs = new FakeFileSystem({ files: { 'src/a.ts': 'TODO', 'src/b.js': 'TODO', 'lib/c.ts': 'TODO' } });
	const out = await use(fs, 'search_files', { query: 'TODO', glob: 'src/**/*.ts' });
	assert.strictEqual(out.summary, 'Search for "TODO" in src/**/*.ts');
	assert.strictEqual(out.text, '1 match for "TODO":\nsrc/a.ts:1: TODO');
});

test('search_files caps the hits and says more exist', async () => {
	const fs = new FakeFileSystem({ files: { 'a.txt': numbered(SEARCH_MAX_HITS + 10, (n) => `needle ${n}`) } });
	const out = await use(fs, 'search_files', { query: 'needle' });
	const lines = out.text.split('\n');
	assert.strictEqual(lines[0], `${SEARCH_MAX_HITS} matches for "needle":`);
	assert.strictEqual(lines.length, 1 + SEARCH_MAX_HITS + 1);
	assert.match(lines[lines.length - 1], /More matches exist/);
});

test('search_files cuts a long line and marks it', async () => {
	const fs = new FakeFileSystem({ files: { 'min.js': `needle ${'z'.repeat(1000)}` } });
	const out = await use(fs, 'search_files', { query: 'needle' });
	const hit = out.text.split('\n')[1];
	assert.ok(hit.endsWith('… [line cut]'));
	assert.ok(hit.length < `min.js:1: `.length + SEARCH_MAX_LINE_CHARS + 20);
});

test('search_files finding nothing is not a failure', async () => {
	const out = await use(new FakeFileSystem({ files: { 'a.txt': 'x' } }), 'search_files', { query: 'zzz' });
	assert.deepStrictEqual([out.ok, out.text], [true, 'No matches found for "zzz".']);
});

test('search_files skips secret-looking, ignored and binary files, and never shows a secret hit even if the host returned one', async () => {
	const fs = new FakeFileSystem({
		files: { 'src/a.ts': 'needle', '.env': 'needle=1', 'dist/c.js': 'needle', 'logo.png': 'needle' },
		binary: ['logo.png'],
		gitignore: 'dist/\n',
	});
	assert.strictEqual((await use(fs, 'search_files', { query: 'needle' })).text, '1 match for "needle":\nsrc/a.ts:1: needle');

	const leaky: FileSystemPort = {
		read: async () => ({ text: '', binary: false, truncated: false }),
		list: async () => [],
		search: async (): Promise<SearchResult> => ({ hits: [{ path: 'config/.env.local', line: 1, text: 'needle=secret' }], moreExist: false }),
		applyEdit: async () => undefined,
	};
	const out = await use(leaky, 'search_files', { query: 'needle' });
	assert.strictEqual(out.text, 'No matches found for "needle".');
	assert.ok(!out.text.includes('secret'));
});

test('search_files rejects an empty query and a glob that leaves the workspace', async () => {
	const fs = new FakeFileSystem({ files: {} });
	for (const input of [{}, { query: '' }, { query: '   ' }, { query: 'x', glob: '../**' }, { query: 'x', glob: '/etc/*' }, { query: 3 }]) {
		const out = await use(fs, 'search_files', input);
		assert.strictEqual(out.ok, false);
		assert.match(out.text, /^Invalid input for search_files: /);
	}
	assert.deepStrictEqual(fs.calls, []);
});

test('every read tool is a read-risk tool with a description and a schema', () => {
	for (const tool of createReadTools(new FakeFileSystem({ files: {} }))) {
		assert.strictEqual(tool.risk, 'read');
		assert.ok(tool.description.length > 20);
		assert.strictEqual((tool.inputSchema as { type: string }).type, 'object');
	}
});

test('search_files tells the assistant when the host stopped before covering every file', async () => {
	const partial = (hits: SearchResult['hits']): FileSystemPort => ({
		read: async () => ({ text: '', binary: false, truncated: false }),
		list: async () => [],
		search: async (): Promise<SearchResult> => ({ hits, moreExist: false, incomplete: true }),
		applyEdit: async () => undefined,
	});
	const none = await use(partial([]), 'search_files', { query: 'x' });
	assert.match(none.text, /^No matches found for "x"\.\n\[The search stopped early/);
	const some = await use(partial([{ path: 'a.ts', line: 1, text: 'x' }]), 'search_files', { query: 'x' });
	assert.match(some.text, /a\.ts:1: x\n\[The search stopped early/);
});
