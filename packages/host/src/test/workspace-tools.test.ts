import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { prepareCall } from '@mittr/core';
import type { BufferPort } from '../ports';
import { TerminalError } from '@mittr/core';
import { FakeDiagnostics } from '@mittr/core/testing';
import { CurrentWorkspaceFileSystem, CurrentWorkspaceTerminal, commandsSupported, createWorkspaceTools } from '../node/workspace-tools';

const noBuffers = (): BufferPort => ({ get: () => undefined, replace: async () => 'not_open' });
const run = (files: CurrentWorkspaceFileSystem, name: string, input: unknown) =>
	prepareCall(createWorkspaceTools(files), { id: 'c', name, input }).run({ signal: new AbortController().signal });

suite('Workspace tools wiring', () => {
	let base: string;
	setup(() => {
		base = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-wt-'));
	});
	teardown(() => fs.rmSync(base, { recursive: true, force: true }));

	test('offers exactly the three read tools', () => {
		const tools = createWorkspaceTools(new CurrentWorkspaceFileSystem(() => undefined, noBuffers));
		assert.deepStrictEqual(tools.names(), ['read_file', 'list_files', 'search_files']);
		assert.ok(tools.definitions().every((d) => d.description.length > 0));
	});

	test('offers get_diagnostics too when the host can read diagnostics, and not otherwise', () => {
		const files = new CurrentWorkspaceFileSystem(() => undefined, noBuffers);
		assert.deepStrictEqual(createWorkspaceTools(files, new FakeDiagnostics([])).names(), ['read_file', 'list_files', 'search_files', 'get_diagnostics']);
		assert.deepStrictEqual(createWorkspaceTools(files).names(), ['read_file', 'list_files', 'search_files']);
	});

	test('with no workspace folder open each tool says so', async () => {
		const files = new CurrentWorkspaceFileSystem(() => undefined, noBuffers);
		for (const [name, input] of [['read_file', { path: 'a.ts' }], ['list_files', {}], ['search_files', { query: 'x' }]] as const) {
			const out = await run(files, name, input);
			assert.deepStrictEqual([out.ok, out.text], [false, 'No workspace is open.'], name);
		}
	});

	test('with a folder the tools work on it, and open editors win over the disk', async () => {
		fs.writeFileSync(path.join(base, 'a.ts'), 'on disk');
		const files = new CurrentWorkspaceFileSystem(() => base, () => ({ get: (p) => (p === 'a.ts' ? 'in the editor' : undefined), replace: async () => 'not_open' }));
		assert.strictEqual((await run(files, 'read_file', { path: 'a.ts' })).text, 'a.ts: lines 1-1 of 1\nin the editor');
		assert.strictEqual((await run(files, 'list_files', {})).text, 'Contents of the workspace root (1 entry):\na.ts');
	});

	test('the root is looked up on every call, so opening or closing a folder takes effect at once', async () => {
		const other = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-wt2-'));
		try {
			fs.writeFileSync(path.join(base, 'first.txt'), '1');
			fs.writeFileSync(path.join(other, 'second.txt'), '2');
			let root: string | undefined = base;
			const files = new CurrentWorkspaceFileSystem(() => root, noBuffers);
			assert.match((await run(files, 'list_files', {})).text, /first\.txt/);
			root = other;
			assert.match((await run(files, 'list_files', {})).text, /second\.txt/);
			root = undefined;
			assert.strictEqual((await run(files, 'list_files', {})).text, 'No workspace is open.');
		} finally {
			fs.rmSync(other, { recursive: true, force: true });
		}
	});

	test('a secret file is still refused when the workspace is real', async () => {
		fs.writeFileSync(path.join(base, '.env'), 'API_KEY=hunter2');
		const files = new CurrentWorkspaceFileSystem(() => base, noBuffers);
		const out = await run(files, 'read_file', { path: '.env' });
		assert.deepStrictEqual([out.ok, out.code], [false, 'refused']);
		assert.ok(!out.text.includes('hunter2'));
	});

	suite('commands', () => {
		const stop = () => new AbortController().signal;

		test('run in the folder that is open right now, looked up on every call', async () => {
			const other = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-wt2-'));
			try {
				let root: string | undefined = fs.realpathSync(base);
				const terminal = new CurrentWorkspaceTerminal(() => root);
				assert.strictEqual((await terminal.run('pwd', { timeoutMs: 5000, signal: stop() })).output.trim(), fs.realpathSync(base));
				root = fs.realpathSync(other);
				assert.strictEqual((await terminal.run('pwd', { timeoutMs: 5000, signal: stop() })).output.trim(), fs.realpathSync(other));
			} finally {
				fs.rmSync(other, { recursive: true, force: true });
			}
		});

		test('with no folder open every call says so and nothing runs', async () => {
			const terminal = new CurrentWorkspaceTerminal(() => undefined);
			await assert.rejects(terminal.run('echo x > out.txt', { timeoutMs: 5000, signal: stop() }), (e: TerminalError) => e instanceof TerminalError && e.message === 'No workspace is open.');
			assert.strictEqual(fs.existsSync(path.join(base, 'out.txt')), false);
		});

		test('hide the editor\'s secrets from the command', async () => {
			const terminal = new CurrentWorkspaceTerminal(() => base, { PATH: process.env.PATH, ANTHROPIC_AUTH_TOKEN: 'sk-hidden' });
			const result = await terminal.run('env', { timeoutMs: 5000, signal: stop() });
			assert.ok(!result.output.includes('sk-hidden'));
		});

		test('are supported everywhere except Windows', () => {
			assert.strictEqual(commandsSupported('darwin'), true);
			assert.strictEqual(commandsSupported('linux'), true);
			assert.strictEqual(commandsSupported('win32'), false);
		});
	});
});
