import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { TerminalError } from '@mittr/core';
import { commandEnvironment } from '../environment';
import { NodeTerminal, OUTPUT_TAIL_CHARS } from '../node/node-terminal';

const alive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};
const until = async (condition: () => boolean, ms: number): Promise<boolean> => {
	const end = Date.now() + ms;
	while (Date.now() < end) {
		if (condition()) {
			return true;
		}
		await new Promise((r) => setTimeout(r, 25));
	}
	return condition();
};

suite('NodeTerminal', function () {
	this.timeout(15000);
	let dir: string;
	let terminal: NodeTerminal;
	const run = (command: string, timeoutMs = 10_000, signal: AbortSignal = new AbortController().signal) => terminal.run(command, { timeoutMs, signal });

	setup(() => {
		dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-term-')));
		terminal = new NodeTerminal(dir);
	});
	teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

	test('runs a command and reports its output and exit code 0', async () => {
		assert.deepStrictEqual(await run('echo hello'), { exitCode: 0, output: 'hello\n', omitted: 0, timedOut: false, cancelled: false });
	});

	test('reports a non-zero exit code with the output', async () => {
		const result = await run('echo bad; exit 3');
		assert.deepStrictEqual([result.exitCode, result.output, result.timedOut, result.cancelled], [3, 'bad\n', false, false]);
	});

	test('runs in the workspace folder', async () => {
		assert.strictEqual((await run('pwd')).output.trim(), dir);
	});

	test('standard output and standard error come together in the order they appeared', async () => {
		const result = await run('echo one; sleep 0.2; echo two 1>&2; sleep 0.2; echo three');
		assert.strictEqual(result.output, 'one\ntwo\nthree\n');
	});

	test('the command gets no input: a read finds it closed instead of waiting', async () => {
		const result = await run('read x; echo "got:$x"');
		assert.deepStrictEqual([result.exitCode, result.output], [0, 'got:\n']);
	});

	test('programs on the search path run, and pipes work', async () => {
		assert.strictEqual((await run('echo hi | tr a-z A-Z')).output, 'HI\n');
	});

	test('UTF-8 text survives, including characters split across chunks', async () => {
		const result = await run('printf "สวัสดี"; sleep 0.1; printf " ✓"');
		assert.strictEqual(result.output, 'สวัสดี ✓');
	});

	test('a secret in the editor\'s environment is not visible to the command, and the safe variables are', async () => {
		const withSecrets = new NodeTerminal(dir, { PATH: process.env.PATH, HOME: '/home/x', LANG: 'en_US.UTF-8', LC_ALL: 'C', ANTHROPIC_AUTH_TOKEN: 'sk-secret-123', NPM_TOKEN: 'npm-secret', OPENAI_API_KEY: 'key-secret', SSH_AUTH_SOCK: '/tmp/agent' });
		const result = await withSecrets.run('env', { timeoutMs: 5000, signal: new AbortController().signal });
		assert.ok(!/secret|sk-|SSH_AUTH_SOCK|TOKEN|API_KEY/.test(result.output), result.output);
		assert.match(result.output, /^HOME=\/home\/x$/m);
		assert.match(result.output, /^LANG=en_US\.UTF-8$/m);
		assert.match(result.output, /^LC_ALL=C$/m);
		assert.match(result.output, /^TERM=dumb$/m);
		assert.match(result.output, /^NO_COLOR=1$/m);
		assert.match(result.output, /^CI=1$/m);
	});

	test('the environment is built from the allow-list only', () => {
		assert.deepStrictEqual(
			commandEnvironment({ PATH: '/bin', HOME: '/h', USER: 'u', FOO: 'x', LC_CTYPE: 'C', TERM: 'xterm', NO_COLOR: undefined }),
			{ PATH: '/bin', HOME: '/h', USER: 'u', LC_CTYPE: 'C', TERM: 'dumb', NO_COLOR: '1', CI: '1' }
		);
	});

	test('a command that runs over its limit is stopped, with its output so far', async () => {
		const started = Date.now();
		const result = await run('echo before; sleep 30', 400);
		assert.deepStrictEqual([result.timedOut, result.cancelled, result.exitCode, result.output], [true, false, null, 'before\n']);
		assert.ok(Date.now() - started < 5000);
	});

	test('a timeout stops the programs the command started, too', async () => {
		const result = await run('sleep 30 & echo $! > child.pid; sleep 30', 500);
		assert.strictEqual(result.timedOut, true);
		const pid = Number(fs.readFileSync(path.join(dir, 'child.pid'), 'utf8'));
		assert.ok(await until(() => !alive(pid), 3000), 'the child program is gone');
	});

	test('Stop ends a running command and its children, and reports it as cancelled', async () => {
		const controller = new AbortController();
		const running = run('sleep 30 & echo $! > child.pid; sleep 30', 20_000, controller.signal);
		await until(() => fs.existsSync(path.join(dir, 'child.pid')), 3000);
		controller.abort();
		const result = await running;
		assert.deepStrictEqual([result.cancelled, result.timedOut, result.exitCode], [true, false, null]);
		const pid = Number(fs.readFileSync(path.join(dir, 'child.pid'), 'utf8'));
		assert.ok(await until(() => !alive(pid), 3000), 'the child program is gone');
	});

	test('a stop that came before the command started runs nothing', async () => {
		const controller = new AbortController();
		controller.abort();
		const result = await run('echo ran > marker.txt', 5000, controller.signal);
		assert.strictEqual(result.cancelled, true);
		assert.strictEqual(fs.existsSync(path.join(dir, 'marker.txt')), false);
	});

	test('a command that ignores the polite stop is killed after a short grace', async () => {
		const controller = new AbortController();
		const started = Date.now();
		const running = run("trap '' TERM; echo ready; sleep 30", 20_000, controller.signal);
		await until(() => Date.now() - started > 300, 1000);
		controller.abort();
		const result = await running;
		assert.strictEqual(result.cancelled, true);
		assert.ok(Date.now() - started < 8000, 'it did not wait for the whole sleep');
	});

	test('something left running in the background that holds the output open does not hang the result', async () => {
		const started = Date.now();
		const result = await run('sleep 30 & echo $! > bg.pid; echo done');
		assert.deepStrictEqual([result.exitCode, result.output], [0, 'done\n']);
		assert.ok(Date.now() - started < 6000);
		const pid = Number(fs.readFileSync(path.join(dir, 'bg.pid'), 'utf8'));
		assert.ok(await until(() => !alive(pid), 3000), 'the background program is gone: commands do not outlive their call');
	});

	test('a huge output keeps only the end and counts what was dropped', async () => {
		const result = await run(`head -c ${OUTPUT_TAIL_CHARS + 500_000} /dev/zero | tr '\\0' x`);
		assert.strictEqual(result.output.length, OUTPUT_TAIL_CHARS);
		assert.strictEqual(result.omitted, 500_000);
	});

	test('a folder that does not exist reports that no workspace is open, and nothing runs', async () => {
		const missing = new NodeTerminal(path.join(dir, 'gone'));
		await assert.rejects(missing.run('echo x > out.txt', { timeoutMs: 1000, signal: new AbortController().signal }), (e: TerminalError) => e instanceof TerminalError && e.message === 'No workspace is open.');
		assert.strictEqual(fs.existsSync(path.join(dir, 'out.txt')), false);
	});

	test('a command that cannot be found is a normal failure with exit code 127 and the shell\'s message', async () => {
		const result = await run('definitely-not-a-command-xyz');
		assert.strictEqual(result.exitCode, 127);
		assert.match(result.output, /not found/);
	});
});
