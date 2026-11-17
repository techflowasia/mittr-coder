import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { FileSystemError, type DirEntry, type FileSystemPort } from '@mittr/core';
import { FakeFileSystem } from '@mittr/core/testing';
import { FileSystemLister } from '../file-lister';
import { rankPaths } from '../mentions';
import { NodeFileSystem } from '../node/node-fs';

const files = (names: string[], gitignore?: string) => new FakeFileSystem({ files: Object.fromEntries(names.map((n) => [n, `text of ${n}`])), ...(gitignore ? { gitignore } : {}) });

suite('FileSystemLister (fake file system)', () => {
	test('lists the files of nested folders as workspace paths with /, folders before their contents, in order', async () => {
		const lister = new FileSystemLister(files(['README.md', 'src/app.ts', 'src/util/math.ts', 'docs/a.md']));
		const listed = await lister.list();
		assert.deepStrictEqual([...listed.paths].sort(), ['README.md', 'docs/a.md', 'src/app.ts', 'src/util/math.ts']);
		assert.strictEqual(listed.incomplete, false);
		assert.deepStrictEqual(listed.paths.slice(0, 1), ['README.md'], 'shallow files come first');
	});

	test('what .gitignore hides is not listed, and node_modules and .git are not walked', async () => {
		const fake = files(['src/a.ts', 'dist/out.js', 'node_modules/pkg/index.js', '.git/config', 'keep.txt'], 'dist/\n');
		const listed = await new FileSystemLister(fake).list();
		assert.deepStrictEqual([...listed.paths].sort(), ['keep.txt', 'src/a.ts']);
		assert.ok(!fake.calls.some((c) => c.method === 'list' && (c.path.startsWith('node_modules') || c.path.startsWith('.git'))), 'those folders were never entered');
	});

	test('the file limit cuts the list and marks it incomplete, and the search still answers', async () => {
		const names = Array.from({ length: 50 }, (_, i) => `f${String(i).padStart(2, '0')}.ts`);
		const listed = await new FileSystemLister(files(names), { maxFiles: 10 }).list();
		assert.strictEqual(listed.paths.length, 10);
		assert.strictEqual(listed.incomplete, true);
		assert.deepStrictEqual(rankPaths(listed.paths, 'f03'), ['f03.ts']);
	});

	test('the folder limit and the depth limit each mark the list incomplete', async () => {
		const many = files(Array.from({ length: 30 }, (_, i) => `d${i}/x.ts`));
		const byDirs = await new FileSystemLister(many, { maxDirs: 5 }).list();
		assert.strictEqual(byDirs.incomplete, true);
		assert.ok(byDirs.paths.length < 30);
		const deep = files(['a/b/c/d/e.ts', 'top.ts']);
		const byDepth = await new FileSystemLister(deep, { maxDepth: 2 }).list();
		assert.strictEqual(byDepth.incomplete, true);
		assert.deepStrictEqual(byDepth.paths, ['top.ts']);
		const enough = await new FileSystemLister(deep, { maxDepth: 4 }).list();
		assert.strictEqual(enough.incomplete, false);
		assert.deepStrictEqual([...enough.paths].sort(), ['a/b/c/d/e.ts', 'top.ts']);
	});

	test('the time limit stops the walk and marks it incomplete', async () => {
		let clock = 0;
		const slow = files(['a/1.ts', 'b/2.ts', 'c/3.ts']);
		const original = slow.list.bind(slow);
		slow.list = async (dir: string) => {
			clock += 1_000;
			return original(dir);
		};
		const listed = await new FileSystemLister(slow, { maxMs: 1_500, now: () => clock }).list();
		assert.strictEqual(listed.incomplete, true);
	});

	test('a folder that cannot be entered is skipped and the rest is still listed', async () => {
		const base = files(['ok/a.ts', 'locked/b.ts', 'top.ts']);
		const port: FileSystemPort = {
			read: base.read.bind(base),
			search: base.search.bind(base),
			write: base.write.bind(base),
			list: async (dir: string): Promise<DirEntry[]> => {
				if (dir === 'locked') {
					throw new FileSystemError('outside_workspace', 'outside');
				}
				return base.list(dir);
			},
		};
		const listed = await new FileSystemLister(port).list();
		assert.deepStrictEqual([...listed.paths].sort(), ['ok/a.ts', 'top.ts']);
		assert.strictEqual(listed.incomplete, false);
	});

	test('a finished list is reused for the cache time and made again after it; two asks at once walk once', async () => {
		let clock = 0;
		const fake = files(['a.ts']);
		const lister = new FileSystemLister(fake, { cacheMs: 5_000, now: () => clock });
		await Promise.all([lister.list(), lister.list()]);
		const walks = () => fake.calls.filter((c) => c.method === 'list' && c.path === '').length;
		assert.strictEqual(walks(), 1);
		clock += 4_999;
		await lister.list();
		assert.strictEqual(walks(), 1, 'still cached');
		clock += 2;
		await lister.list();
		assert.strictEqual(walks(), 2, 'expired');
	});
});

suite('FileSystemLister (real file system)', () => {
	let base: string;
	let root: string;
	setup(() => {
		base = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-lister-'));
		root = path.join(base, 'ws');
		fs.mkdirSync(path.join(root, 'src'), { recursive: true });
		fs.mkdirSync(path.join(base, 'outside'));
		fs.writeFileSync(path.join(root, 'src', 'app.ts'), 'export const a = 1;\n');
		fs.writeFileSync(path.join(root, '.env'), 'API_TOKEN=SECRET');
		fs.writeFileSync(path.join(root, '.gitignore'), 'ignored.txt\n');
		fs.writeFileSync(path.join(root, 'ignored.txt'), 'x');
		fs.writeFileSync(path.join(base, 'outside', 'secret.txt'), 'OUTSIDE');
	});
	teardown(() => fs.rmSync(base, { recursive: true, force: true }));
	const link = (name: string, target: string): boolean => {
		try {
			fs.symlinkSync(target, path.join(root, name));
			return true;
		} catch {
			return false;
		}
	};

	test('lists real files, honors .gitignore, and the picker never offers a secret-looking name', async () => {
		const listed = await new FileSystemLister(new NodeFileSystem(root)).list();
		assert.ok(listed.paths.includes('src/app.ts'));
		assert.ok(!listed.paths.includes('ignored.txt'));
		assert.ok(!rankPaths(listed.paths, '').includes('.env'), 'a secret-looking file is never offered');
		assert.strictEqual(listed.incomplete, false);
	});

	test('a link to a folder outside the workspace is not followed', async function () {
		if (!link('escape', path.join(base, 'outside'))) {
			return this.skip();
		}
		const listed = await new FileSystemLister(new NodeFileSystem(root)).list();
		assert.ok(!listed.paths.some((p) => p.includes('secret.txt')), JSON.stringify(listed.paths));
	});

	test('a link that loops back inside the workspace ends, bounded, and is marked incomplete', async function () {
		if (!link('loop', root)) {
			return this.skip();
		}
		const listed = await new FileSystemLister(new NodeFileSystem(root), { maxDepth: 3 }).list();
		assert.ok(listed.paths.length < 100);
		assert.strictEqual(listed.incomplete, true);
		assert.ok(listed.paths.includes('src/app.ts'));
	});
});
