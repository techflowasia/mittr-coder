import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { NodeFiles } from '../node/node-history-files';

suite('NodeFiles (saved conversations on disk)', () => {
	let base: string;
	let dir: string;
	let files: NodeFiles;
	setup(() => {
		base = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-hist-'));
		dir = path.join(base, 'conversations');
		files = new NodeFiles(dir);
	});
	teardown(() => fs.rmSync(base, { recursive: true, force: true }));

	test('writes a file, creating the folder, and reads it back', async () => {
		await files.writeAtomic('a.json', '{"x":1}');
		assert.strictEqual(fs.readFileSync(path.join(dir, 'a.json'), 'utf8'), '{"x":1}');
		assert.strictEqual(await files.read('a.json', 1000), '{"x":1}');
	});

	test('writing again replaces the whole file and leaves no temporary file behind', async () => {
		await files.writeAtomic('a.json', 'first');
		await files.writeAtomic('a.json', 'second, longer');
		assert.strictEqual(await files.read('a.json', 1000), 'second, longer');
		assert.deepStrictEqual(fs.readdirSync(dir), ['a.json']);
	});

	test('a write that fails leaves the old file as it was and no temporary file', async () => {
		await files.writeAtomic('a.json', 'keep me');
		// A folder in the way of the target makes the final step fail after the new text was written to a temporary file.
		fs.rmSync(path.join(dir, 'a.json'));
		fs.mkdirSync(path.join(dir, 'a.json'));
		fs.writeFileSync(path.join(dir, 'a.json', 'inner'), 'x');
		await assert.rejects(files.writeAtomic('a.json', 'new text'));
		assert.deepStrictEqual(fs.readdirSync(dir), ['a.json']);
		assert.ok(fs.statSync(path.join(dir, 'a.json')).isDirectory());
	});

	test('a file over the size limit, a missing file, and a folder are read as nothing', async () => {
		await files.writeAtomic('big.json', 'x'.repeat(101));
		assert.strictEqual(await files.read('big.json', 100), undefined);
		assert.strictEqual(await files.read('nope.json', 100), undefined);
		fs.mkdirSync(path.join(dir, 'dir.json'));
		assert.strictEqual(await files.read('dir.json', 100), undefined);
	});

	test('names that are paths, or that are not plain json file names, are never touched', async () => {
		const outside = path.join(base, 'outside.json');
		fs.writeFileSync(outside, 'secret');
		for (const name of ['../outside.json', '..\\outside.json', 'a/b.json', '/etc/passwd', 'outside', 'a.txt', '.json', '', 'x'.repeat(70) + '.json']) {
			assert.strictEqual(await files.read(name, 1000), undefined, name);
			await assert.rejects(files.writeAtomic(name, 'x'), /not valid/, name);
			await files.remove(name);
		}
		assert.strictEqual(fs.readFileSync(outside, 'utf8'), 'secret');
		assert.strictEqual(fs.existsSync(path.join(base, 'x.json')), false);
	});

	test('removing a file removes only it, and removing a missing file is fine', async () => {
		await files.writeAtomic('a.json', '1');
		await files.writeAtomic('b.json', '2');
		await files.remove('a.json');
		await files.remove('gone.json');
		assert.deepStrictEqual(await files.list(), ['b.json']);
	});

	test('listing a folder that does not exist gives nothing, and only files are listed', async () => {
		assert.deepStrictEqual(await files.list(), []);
		await files.writeAtomic('a.json', '1');
		fs.mkdirSync(path.join(dir, 'sub'));
		assert.deepStrictEqual(await files.list(), ['a.json']);
	});
});
