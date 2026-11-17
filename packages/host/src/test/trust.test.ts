import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { loadTrust, resolveTrust, saveTrust } from '../node/trust';

let dir: string;
let file: string;
setup(() => {
	dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-cli-trust-')));
	file = path.join(dir, 'conf', 'trusted.json');
});
teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

suite('Trusted folders', () => {
	test('a missing file is an empty list', () => {
		assert.deepStrictEqual(loadTrust(file), { folders: [] });
	});

	test('saving creates the directory and the file owner-only, and lists the folder', () => {
		saveTrust(file, '/work/a');
		assert.deepStrictEqual(loadTrust(file).folders, ['/work/a']);
		assert.strictEqual(fs.statSync(file).mode & 0o777, 0o600);
		assert.strictEqual(fs.statSync(path.dirname(file)).mode & 0o777, 0o700);
		saveTrust(file, '/work/b');
		saveTrust(file, '/work/a');
		assert.deepStrictEqual(loadTrust(file).folders, ['/work/a', '/work/b']);
		assert.deepStrictEqual(fs.readdirSync(path.dirname(file)), ['trusted.json'], 'no temporary file is left');
	});

	test('only exact absolute paths are kept, and bad content or a bad shape is an empty list', () => {
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, JSON.stringify({ folders: ['/ok', 'relative', 5, null, '/also'] }), { mode: 0o600 });
		assert.deepStrictEqual(loadTrust(file).folders, ['/ok', '/also']);
		fs.writeFileSync(file, '{"folders": "nope"}', { mode: 0o600 });
		assert.deepStrictEqual(loadTrust(file).folders, []);
		fs.writeFileSync(file, 'not json', { mode: 0o600 });
		const bad = loadTrust(file);
		assert.deepStrictEqual(bad.folders, []);
		assert.match(bad.problem ?? '', /not valid JSON/);
	});

	test('a list that others can write is not used, and nothing is added to it', () => {
		saveTrust(file, '/work/a');
		fs.chmodSync(file, 0o666);
		const list = loadTrust(file);
		assert.deepStrictEqual(list.folders, []);
		assert.match(list.problem ?? '', /can be changed by other users/);
		assert.throws(() => saveTrust(file, '/work/b'), /can be changed by other users/);
	});

	test('a list owned by someone else is not used', () => {
		saveTrust(file, '/work/a');
		assert.match(loadTrust(file, (process.getuid?.() ?? 0) + 1).problem ?? '', /not owned by you/);
	});
});

suite('Deciding whether a folder is trusted', () => {
	const folder = '/work/a';

	test('a folder in the list is trusted, a parent of a listed folder is not, and a listed parent does not cover a child', async () => {
		saveTrust(file, folder);
		assert.deepStrictEqual(await resolveTrust({ folder, file, flag: false }), { trusted: true, via: 'list' });
		assert.strictEqual((await resolveTrust({ folder: '/work', file, flag: false })).trusted, false);
		assert.strictEqual((await resolveTrust({ folder: '/work/a/child', file, flag: false })).trusted, false);
	});

	test('--trust trusts for this run and saves nothing', async () => {
		const decision = await resolveTrust({ folder, file, flag: true });
		assert.deepStrictEqual(decision, { trusted: true, via: 'flag' });
		assert.strictEqual(fs.existsSync(file), false);
	});

	test('with a terminal an unlisted folder is asked about: yes is saved, anything else is not', async () => {
		const yes = await resolveTrust({ folder, file, flag: false, ask: async () => true });
		assert.deepStrictEqual(yes, { trusted: true, via: 'asked' });
		assert.deepStrictEqual(loadTrust(file).folders, [folder]);
		const no = await resolveTrust({ folder: '/work/other', file, flag: false, ask: async () => false });
		assert.strictEqual(no.trusted, false);
		assert.deepStrictEqual(loadTrust(file).folders, [folder]);
	});

	test('a folder that is listed is never asked about', async () => {
		saveTrust(file, folder);
		let asked = 0;
		await resolveTrust({ folder, file, flag: false, ask: async () => (asked++, true) });
		assert.strictEqual(asked, 0);
	});

	test('with nobody to ask the folder is untrusted and the note says how to trust it for this run', async () => {
		const decision = await resolveTrust({ folder, file, flag: false });
		assert.strictEqual(decision.trusted, false);
		assert.match(decision.note ?? '', /--trust/);
	});

	test('an unsafe list is not used and not changed even when the user says yes, but the run can still be trusted', async () => {
		saveTrust(file, '/work/x');
		fs.chmodSync(file, 0o666);
		const decision = await resolveTrust({ folder, file, flag: false, ask: async () => true });
		assert.strictEqual(decision.trusted, true);
		assert.match(decision.note ?? '', /can be changed by other users/);
		fs.chmodSync(file, 0o600);
		assert.deepStrictEqual(loadTrust(file).folders, ['/work/x'], 'nothing was written to the unsafe list');
	});
});
