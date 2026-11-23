import * as assert from 'assert';
import { promises as fs } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { FileLock } from '../node/node-lock';
import { nodeCrypto, systemClock } from '../node/node-system';
import { readMittrEnvironment } from '../mittr-environment';

suite('FileLock', () => {
	let dir: string;
	let file: string;

	setup(async () => {
		dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mittr-lock-'));
		file = path.join(dir, 'nested', 'mittr-refresh.lock');
	});

	teardown(async () => {
		await fs.rm(dir, { recursive: true, force: true });
	});

	const options = { timeoutMs: 500, staleAfterMs: 60_000 };

	test('the first window gets the lock and releasing it removes the file', async () => {
		const lock = new FileLock(file, 10);
		const release = await lock.acquire(options);
		assert.ok(release);
		await fs.access(file);
		await release();
		await assert.rejects(fs.access(file));
	});

	test('a second window waits, gives up at its timeout, and gets the lock once the first releases', async () => {
		const a = new FileLock(file, 10);
		const b = new FileLock(file, 10);
		const releaseA = await a.acquire(options);
		assert.ok(releaseA);
		const started = Date.now();
		assert.strictEqual(await b.acquire({ timeoutMs: 120, staleAfterMs: 60_000 }), undefined);
		assert.ok(Date.now() - started >= 100, 'it waited for the timeout');
		const waiting = b.acquire({ timeoutMs: 2_000, staleAfterMs: 60_000 });
		setTimeout(() => void releaseA(), 60);
		const releaseB = await waiting;
		assert.ok(releaseB, 'taken once released');
		await releaseB();
	});

	test('two windows never hold it at the same time', async () => {
		let inside = 0;
		let overlap = false;
		const worker = async () => {
			const release = await new FileLock(file, 5).acquire({ timeoutMs: 5_000, staleAfterMs: 60_000 });
			assert.ok(release);
			inside++;
			overlap ||= inside > 1;
			await new Promise((resolve) => setTimeout(resolve, 15));
			inside--;
			await release();
		};
		await Promise.all(Array.from({ length: 6 }, worker));
		assert.strictEqual(overlap, false);
	});

	test('a lock left by a window that closed is taken over once it is stale', async () => {
		await fs.mkdir(path.dirname(file), { recursive: true });
		await fs.writeFile(file, 'left-behind-by-a-crashed-window');
		const old = new Date(Date.now() - 120_000);
		await fs.utimes(file, old, old);
		const release = await new FileLock(file, 10).acquire({ timeoutMs: 1_000, staleAfterMs: 60_000 });
		assert.ok(release, 'the stale lock was taken over');
		const leftovers = (await fs.readdir(path.dirname(file))).filter((name) => name.includes('stale'));
		assert.deepStrictEqual(leftovers, [], 'the moved file is cleaned up');
		await release();
	});

	test('a lock that is not stale is not taken over', async () => {
		await fs.mkdir(path.dirname(file), { recursive: true });
		await fs.writeFile(file, 'held-by-a-live-window');
		assert.strictEqual(await new FileLock(file, 10).acquire({ timeoutMs: 150, staleAfterMs: 60_000 }), undefined);
		assert.strictEqual(await fs.readFile(file, 'utf8'), 'held-by-a-live-window');
	});

	test('releasing does not remove a lock that another window took over meanwhile', async () => {
		const a = new FileLock(file, 10);
		const release = await a.acquire(options);
		assert.ok(release);
		await fs.writeFile(file, 'taken-over-by-someone-else');
		await release();
		assert.strictEqual(await fs.readFile(file, 'utf8'), 'taken-over-by-someone-else');
	});

	test('releasing twice is harmless', async () => {
		const release = await new FileLock(file, 10).acquire(options);
		assert.ok(release);
		await release();
		await release();
	});
});

suite('Node crypto and clock for PKCE', () => {
	test('a verifier is random hex of the asked length, and not the same twice', () => {
		const one = nodeCrypto.randomHex(32);
		assert.match(one, /^[0-9a-f]{64}$/);
		assert.notStrictEqual(one, nodeCrypto.randomHex(32));
	});

	test('the S256 challenge matches the RFC 7636 example', () => {
		assert.strictEqual(
			nodeCrypto.sha256Base64Url('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
			'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
		);
	});

	test('the clock tells the time and sleeps', async () => {
		const before = systemClock.now();
		await systemClock.sleep(20);
		assert.ok(systemClock.now() - before >= 15);
	});
});

suite('Mittr environment setting', () => {
	test('only the user level counts: a workspace or folder value is ignored', () => {
		assert.strictEqual(
			readMittrEnvironment(() => ({ globalValue: undefined, workspaceValue: 'dev', workspaceFolderValue: 'local' } as never)),
			'prod'
		);
		assert.strictEqual(readMittrEnvironment(() => ({ globalValue: 'dev' })), 'dev');
		assert.strictEqual(readMittrEnvironment(() => ({ globalValue: 'local', workspaceValue: 'prod' } as never)), 'local');
	});

	test('a missing, wrong or non-text value is prod', () => {
		assert.strictEqual(readMittrEnvironment(() => undefined), 'prod');
		for (const value of ['https://evil.example.com', 42, null, {}, ['dev']]) {
			assert.strictEqual(readMittrEnvironment(() => ({ globalValue: value })), 'prod', JSON.stringify(value));
		}
	});

	test('it asks for the setting by its short name', () => {
		const asked: string[] = [];
		readMittrEnvironment((key) => {
			asked.push(key);
			return undefined;
		});
		assert.deepStrictEqual(asked, ['mittr.environment']);
	});
});
