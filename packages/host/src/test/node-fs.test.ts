import * as assert from 'assert';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { FileSystemError, ToolRegistry, createReadTools, prepareCall, type FileSystemPort } from '@mittr/core';
import { NodeFileSystem, noWorkspaceFileSystem } from '../node/node-fs';

interface Workspace {
	root: string;
	outside: string;
	write(relative: string, content: string | Buffer): void;
	link(relative: string, target: string): boolean;
}

function makeWorkspace(): Workspace {
	const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-fs-'));
	const root = path.join(base, 'ws');
	const outside = path.join(base, 'outside');
	fs.mkdirSync(root);
	fs.mkdirSync(outside);
	fs.writeFileSync(path.join(outside, 'secret.txt'), 'TOP SECRET OUTSIDE');
	return {
		root,
		outside,
		write(relative, content) {
			const file = path.join(root, ...relative.split('/'));
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, content);
		},
		link(relative, target) {
			try {
				fs.symlinkSync(target, path.join(root, ...relative.split('/')));
				return true;
			} catch {
				return false; // some platforms do not allow creating links without privileges
			}
		},
	};
}

const noSecrets = () => false;
const names = (entries: Array<{ name: string; isDirectory: boolean }>) => entries.map((e) => `${e.name}${e.isDirectory ? '/' : ''}`).sort();

suite('NodeFileSystem', () => {
	let ws: Workspace;
	let nfs: NodeFileSystem;
	setup(() => {
		ws = makeWorkspace();
		nfs = new NodeFileSystem(ws.root);
	});
	teardown(() => fs.rmSync(path.dirname(ws.root), { recursive: true, force: true }));

	suite('read', () => {
		test('returns text, flags binary files, and flags a file cut at the byte limit', async () => {
			ws.write('a.txt', 'hello\nworld');
			ws.write('bin.dat', Buffer.from([1, 2, 0, 3]));
			ws.write('big.txt', 'x'.repeat(50));
			assert.deepStrictEqual(await nfs.read('a.txt', { maxBytes: 1000 }), { text: 'hello\nworld', binary: false, truncated: false });
			assert.deepStrictEqual(await nfs.read('bin.dat', { maxBytes: 1000 }), { text: '', binary: true, truncated: false });
			assert.deepStrictEqual(await nfs.read('big.txt', { maxBytes: 10 }), { text: 'x'.repeat(10), binary: false, truncated: true });
		});

		test('reports a missing file and a folder as such', async () => {
			ws.write('dir/x.txt', 'x');
			await assert.rejects(nfs.read('nope.txt', { maxBytes: 10 }), (e: FileSystemError) => e.code === 'not_found');
			await assert.rejects(nfs.read('dir', { maxBytes: 10 }), (e: FileSystemError) => e.code === 'is_a_directory');
			await assert.rejects(nfs.read('a.txt/x', { maxBytes: 10 }), (e: FileSystemError) => e.code === 'not_found');
		});

		test('refuses anything that is not a regular file, such as a pipe, instead of blocking on it', async function () {
			try {
				execFileSync('mkfifo', [path.join(ws.root, 'pipe.txt')]);
			} catch {
				return this.skip(); // no mkfifo here (for example on Windows)
			}
			const result = await Promise.race([
				nfs.read('pipe.txt', { maxBytes: 100 }).then(() => 'read', (e: FileSystemError) => e.code),
				new Promise<string>((resolve) => setTimeout(() => resolve('HUNG'), 2000)),
			]);
			assert.strictEqual(result, 'failed');
		});

		test('refuses a path that climbs out of the root even if it reaches the adapter', async () => {
			await assert.rejects(nfs.read('../outside/secret.txt', { maxBytes: 100 }), (e: FileSystemError) => e.code === 'outside_workspace');
		});

		test('refuses a link that points outside, for a file and for a folder, and never returns the target text', async function () {
			if (!ws.link('escape.txt', path.join(ws.outside, 'secret.txt')) || !ws.link('escape-dir', ws.outside)) {
				return this.skip();
			}
			await assert.rejects(nfs.read('escape.txt', { maxBytes: 100 }), (e: FileSystemError) => e.code === 'outside_workspace');
			await assert.rejects(nfs.read('escape-dir/secret.txt', { maxBytes: 100 }), (e: FileSystemError) => e.code === 'outside_workspace');
			await assert.rejects(nfs.list('escape-dir'), (e: FileSystemError) => e.code === 'outside_workspace');
		});

		test('allows a link that stays inside the workspace', async function () {
			ws.write('real.txt', 'inside');
			if (!ws.link('alias.txt', path.join(ws.root, 'real.txt'))) {
				return this.skip();
			}
			assert.strictEqual((await nfs.read('alias.txt', { maxBytes: 100 })).text, 'inside');
		});
	});

	suite('list', () => {
		test('lists the root and a folder with folders marked', async () => {
			ws.write('README.md', '');
			ws.write('src/a.ts', '');
			ws.write('src/deep/b.ts', '');
			assert.deepStrictEqual(names(await nfs.list('')), ['README.md', 'src/']);
			assert.deepStrictEqual(names(await nfs.list('src')), ['a.ts', 'deep/']);
		});

		test('hides .git and anything the root and nested ignore files hide, honoring negation', async () => {
			ws.write('.gitignore', 'dist/\n*.log\n');
			ws.write('.git/config', '');
			ws.write('dist/out.js', '');
			ws.write('a.log', '');
			ws.write('keep.txt', '');
			ws.write('pkg/.gitignore', '!important.log\nlocal.txt\n');
			ws.write('pkg/important.log', '');
			ws.write('pkg/other.log', '');
			ws.write('pkg/local.txt', '');
			ws.write('pkg/code.ts', '');
			assert.deepStrictEqual(names(await nfs.list('')), ['.gitignore', 'keep.txt', 'pkg/']);
			assert.deepStrictEqual(names(await nfs.list('pkg')), ['.gitignore', 'code.ts', 'important.log']);
		});

		test('shows secret-looking names (a name is not a secret)', async () => {
			ws.write('.env', 'K=1');
			assert.deepStrictEqual(names(await nfs.list('')), ['.env']);
		});

		test('marks a link to a folder as a folder, and reports a broken link as a file', async function () {
			ws.write('real/x.txt', '');
			if (!ws.link('to-real', path.join(ws.root, 'real')) || !ws.link('broken', path.join(ws.root, 'missing'))) {
				return this.skip();
			}
			assert.deepStrictEqual(names(await nfs.list('')), ['broken', 'real/', 'to-real/']);
		});

		test('fails for a file, a missing folder, and a folder outside', async () => {
			ws.write('a.txt', '');
			await assert.rejects(nfs.list('a.txt'), (e: FileSystemError) => e.code === 'not_a_directory');
			await assert.rejects(nfs.list('nope'), (e: FileSystemError) => e.code === 'not_found');
			await assert.rejects(nfs.list('../outside'), (e: FileSystemError) => e.code === 'outside_workspace');
		});
	});

	suite('search', () => {
		test('finds lines case-insensitively with file and line number, in a stable order', async () => {
			ws.write('src/b.ts', '\n\nParseConfig()');
			ws.write('src/a.ts', 'x\nconst parseconfig = 1\r\nparseCONFIG');
			const result = await nfs.search({ query: 'PARSECONFIG', limit: 10, exclude: noSecrets });
			assert.deepStrictEqual(result.hits.map((h) => `${h.path}:${h.line}`), ['src/a.ts:2', 'src/a.ts:3', 'src/b.ts:3']);
			assert.strictEqual(result.hits[0].text, 'const parseconfig = 1', 'Windows line endings are not part of the text');
			assert.strictEqual(result.moreExist, false);
			assert.strictEqual(result.incomplete, undefined);
		});

		test('honors a glob', async () => {
			ws.write('src/a.ts', 'TODO');
			ws.write('src/b.js', 'TODO');
			ws.write('lib/c.ts', 'TODO');
			const result = await nfs.search({ query: 'todo', glob: 'src/**/*.ts', limit: 10, exclude: noSecrets });
			assert.deepStrictEqual(result.hits.map((h) => h.path), ['src/a.ts']);
		});

		test('skips ignored folders, .git, binary files, files over the size limit, and what the caller excludes', async () => {
			const small = new NodeFileSystem(ws.root, { maxSearchFileBytes: 100 });
			ws.write('.gitignore', 'node_modules/\n');
			ws.write('node_modules/pkg/x.js', 'needle');
			ws.write('.git/config', 'needle');
			ws.write('bin.dat', Buffer.from('needle\0'));
			ws.write('huge.txt', `needle ${'z'.repeat(500)}`);
			ws.write('.env', 'needle=1');
			ws.write('ok.txt', 'needle');
			const result = await small.search({ query: 'needle', limit: 10, exclude: (p) => p === '.env' });
			assert.deepStrictEqual(result.hits.map((h) => h.path), ['ok.txt']);
		});

		test('stops at the hit limit and says more exist', async () => {
			ws.write('a.txt', Array.from({ length: 20 }, (_, i) => `needle ${i}`).join('\n'));
			const result = await nfs.search({ query: 'needle', limit: 5, exclude: noSecrets });
			assert.strictEqual(result.hits.length, 5);
			assert.strictEqual(result.moreExist, true);
		});

		test('never follows links, so text outside the workspace cannot be found', async function () {
			if (!ws.link('escape-dir', ws.outside) || !ws.link('escape.txt', path.join(ws.outside, 'secret.txt'))) {
				return this.skip();
			}
			const result = await nfs.search({ query: 'TOP SECRET', limit: 10, exclude: noSecrets });
			assert.deepStrictEqual(result.hits, []);
		});

		test('reports itself incomplete when it stops because there are too many files', async () => {
			for (let i = 0; i < 6; i++) {
				ws.write(`f${i}.txt`, i === 5 ? 'needle' : 'nothing');
			}
			const limited = new NodeFileSystem(ws.root, { maxSearchFiles: 3 });
			const result = await limited.search({ query: 'needle', limit: 10, exclude: noSecrets });
			assert.deepStrictEqual(result.hits, []);
			assert.strictEqual(result.incomplete, true);
		});

		test('stops when the caller cancels', async () => {
			for (let i = 0; i < 10; i++) {
				ws.write(`f${i}.txt`, 'needle');
			}
			const controller = new AbortController();
			controller.abort();
			const result = await nfs.search({ query: 'needle', limit: 10, exclude: noSecrets, signal: controller.signal });
			assert.deepStrictEqual(result.hits, []);
		});
	});

	suite('write', () => {
		const code = (c: string) => (e: FileSystemError) => e instanceof FileSystemError && e.code === c;
		const disk = (relative: string) => fs.readFileSync(path.join(ws.root, ...relative.split('/')), 'utf8');

		test('replaces the text of an existing file when it is still as expected', async () => {
			ws.write('a.txt', 'one');
			await nfs.write('a.txt', 'two', 'one');
			assert.strictEqual(disk('a.txt'), 'two');
		});

		test('refuses when the file is not as expected and leaves it alone', async () => {
			ws.write('a.txt', 'edited by the user');
			await assert.rejects(nfs.write('a.txt', 'two', 'one'), code('changed'));
			assert.strictEqual(disk('a.txt'), 'edited by the user');
		});

		test('a missing file for an edit reports not found', async () => {
			await assert.rejects(nfs.write('nope.txt', 'x', 'was'), code('not_found'));
		});

		test('keeps the exact text, including Windows line endings and a byte order mark', async () => {
			ws.write('crlf.txt', '\uFEFFa\r\nb\r\n');
			await nfs.write('crlf.txt', '\uFEFFa\r\nX\r\n', '\uFEFFa\r\nb\r\n');
			assert.strictEqual(disk('crlf.txt'), '\uFEFFa\r\nX\r\n');
		});

		test('refuses a file that is not valid UTF-8 rather than damaging it', async () => {
			const bytes = Buffer.from([0x61, 0xff, 0xfe, 0x62]);
			ws.write('latin.txt', bytes);
			await assert.rejects(nfs.write('latin.txt', 'x', bytes.toString('utf8')), code('failed'));
			assert.deepStrictEqual(fs.readFileSync(path.join(ws.root, 'latin.txt')), bytes);
		});

		test('creates a new file and the folders above it', async () => {
			await nfs.write('src/util/new.ts', 'export {};', null);
			assert.strictEqual(disk('src/util/new.ts'), 'export {};');
		});

		test('never replaces an existing file when creating', async () => {
			ws.write('a.txt', 'keep');
			await assert.rejects(nfs.write('a.txt', 'x', null), code('changed'));
			assert.strictEqual(disk('a.txt'), 'keep');
			ws.write('dir/b.txt', 'b');
			await assert.rejects(nfs.write('dir', 'x', null), code('changed'));
		});

		test('does not create a file below a file', async () => {
			ws.write('a.txt', 'file');
			await assert.rejects(nfs.write('a.txt/inner.txt', 'x', null), code('failed'));
			assert.strictEqual(disk('a.txt'), 'file');
		});

		test('refuses a path that leaves the workspace', async () => {
			await assert.rejects(nfs.write('../outside/x.txt', 'x', null), code('outside_workspace'));
			assert.strictEqual(fs.existsSync(path.join(ws.outside, 'x.txt')), false);
		});

		test('does not write through a link that leaves the workspace, to a file or a folder', async function () {
			if (!ws.link('escape.txt', path.join(ws.outside, 'secret.txt')) || !ws.link('escape-dir', ws.outside)) {
				this.skip();
			}
			await assert.rejects(nfs.write('escape.txt', 'x', 'TOP SECRET OUTSIDE'), code('outside_workspace'));
			await assert.rejects(nfs.write('escape-dir/new.txt', 'x', null), code('outside_workspace'));
			assert.strictEqual(fs.readFileSync(path.join(ws.outside, 'secret.txt'), 'utf8'), 'TOP SECRET OUTSIDE');
			assert.strictEqual(fs.existsSync(path.join(ws.outside, 'new.txt')), false);
		});

		test('treats a link that points nowhere as an existing file and does not write through it', async function () {
			if (!ws.link('dangling.txt', path.join(ws.outside, 'not-there.txt'))) {
				this.skip();
			}
			await assert.rejects(nfs.write('dangling.txt', 'x', null), code('changed'));
			assert.strictEqual(fs.existsSync(path.join(ws.outside, 'not-there.txt')), false);
		});
	});

	test('a workspace root that does not exist reports that no workspace is open', async () => {
		const missing = new NodeFileSystem(path.join(ws.root, 'does-not-exist'));
		await assert.rejects(missing.list(''), (e: FileSystemError) => e.code === 'no_workspace');
	});

	test('with no folder open every call says so', async () => {
		const none = noWorkspaceFileSystem();
		for (const run of [() => none.read('a', { maxBytes: 1 }), () => none.list(''), () => none.search({ query: 'x', limit: 1, exclude: noSecrets }), () => none.write('a', '', null)]) {
			await assert.rejects(run(), (e: FileSystemError) => e.code === 'no_workspace');
		}
	});

	suite('remove (undo of a created file)', () => {
		const code = (c: string) => (e: FileSystemError) => e instanceof FileSystemError && e.code === c;
		const exists = (relative: string) => fs.existsSync(path.join(ws.root, ...relative.split('/')));

		test('deletes a plain file whose text is still what was expected', async () => {
			ws.write('notes/plan.md', 'plan');
			await nfs.remove('notes/plan.md', 'plan');
			assert.strictEqual(exists('notes/plan.md'), false);
		});

		test('refuses and keeps the file when its text is not what was expected', async () => {
			ws.write('a.txt', 'plan plus the user\'s own lines');
			await assert.rejects(nfs.remove('a.txt', 'plan'), code('changed'));
			assert.strictEqual(exists('a.txt'), true);
		});

		test('a file that is gone is reported as not found', async () => {
			await assert.rejects(nfs.remove('gone.txt', 'x'), code('not_found'));
		});

		test('a path outside the workspace is refused', async () => {
			await assert.rejects(nfs.remove('../outside/secret.txt', 'TOP SECRET OUTSIDE'), code('outside_workspace'));
			assert.strictEqual(fs.existsSync(path.join(ws.outside, 'secret.txt')), true);
		});

		test('a folder is never deleted', async () => {
			ws.write('dir/a.txt', 'x');
			await assert.rejects(nfs.remove('dir', ''), code('changed'));
			assert.strictEqual(exists('dir/a.txt'), true);
		});

		test('a link is never followed or deleted, even one that points at a file with the expected text', async function () {
			ws.write('real.txt', 'plan');
			if (!ws.link('link.txt', path.join(ws.root, 'real.txt'))) {
				return this.skip();
			}
			await assert.rejects(nfs.remove('link.txt', 'plan'), code('changed'));
			assert.strictEqual(exists('real.txt'), true);
			assert.strictEqual(fs.lstatSync(path.join(ws.root, 'link.txt')).isSymbolicLink(), true);
		});

		test('a file reached through a link above it is refused, and the file outside is untouched', async function () {
			if (!ws.link('via', ws.outside)) {
				return this.skip();
			}
			await assert.rejects(nfs.remove('via/secret.txt', 'TOP SECRET OUTSIDE'), code('outside_workspace'));
			assert.strictEqual(fs.existsSync(path.join(ws.outside, 'secret.txt')), true);
		});

		test('binary content is not deleted', async () => {
			ws.write('b.bin', Buffer.from([0, 1, 2]));
			await assert.rejects(nfs.remove('b.bin', '\u0000\u0001\u0002'), code('changed'));
			assert.strictEqual(exists('b.bin'), true);
		});

		test('with no folder open it says so', async () => {
			await assert.rejects(noWorkspaceFileSystem().remove('a', 'b'), code('no_workspace'));
		});
	});

	suite('through the read tools', () => {
		const use = async (port: FileSystemPort, name: string, input: unknown) =>
			prepareCall(new ToolRegistry(createReadTools(port)), { id: 'c', name, input }).run({ signal: new AbortController().signal });

		test('read_file refuses .env without reading it, and reports a link to the outside', async function () {
			ws.write('.env', 'API_KEY=abc');
			const refused = await use(nfs, 'read_file', { path: '.env' });
			assert.deepStrictEqual([refused.ok, refused.code], [false, 'refused']);
			assert.ok(!refused.text.includes('abc'));
			if (ws.link('escape.txt', path.join(ws.outside, 'secret.txt'))) {
				const escaped = await use(nfs, 'read_file', { path: 'escape.txt' });
				assert.deepStrictEqual([escaped.ok, escaped.text], [false, 'escape.txt is outside the workspace.']);
			}
		});

		test('list, read, and search work together on a real folder', async () => {
			ws.write('.gitignore', 'dist/\n');
			ws.write('src/app.ts', 'export const answer = 42;\n');
			ws.write('dist/out.js', 'answer');
			assert.strictEqual((await use(nfs, 'list_files', {})).text, 'Contents of the workspace root (2 entries):\nsrc/\n.gitignore');
			assert.strictEqual((await use(nfs, 'read_file', { path: 'src/app.ts' })).text, 'src/app.ts: lines 1-1 of 1\nexport const answer = 42;');
			assert.strictEqual((await use(nfs, 'search_files', { query: 'ANSWER' })).text, '1 match for "ANSWER":\nsrc/app.ts:1: export const answer = 42;');
		});

		test('with no workspace folder each tool says no workspace is open', async () => {
			const none = noWorkspaceFileSystem();
			for (const [name, input] of [['read_file', { path: 'a' }], ['list_files', {}], ['search_files', { query: 'x' }]] as const) {
				const out = await use(none, name, input);
				assert.deepStrictEqual([out.ok, out.text], [false, 'No workspace is open.']);
			}
		});
	});
});
