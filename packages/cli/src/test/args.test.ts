import * as assert from 'assert';
import { USAGE, parseArgs } from '../args';

const ok = (argv: string[]) => {
	const r = parseArgs(argv);
	assert.ok(r.ok, JSON.stringify(r));
	return r.args;
};
const bad = (argv: string[]) => {
	const r = parseArgs(argv);
	assert.strictEqual(r.ok, false, argv.join(' '));
	return r.ok ? '' : r.message;
};

suite('Command line', () => {
	test('no arguments is an interactive session with nothing set', () => {
		assert.deepStrictEqual(ok([]), { help: false, version: false, trust: false });
	});

	test('-p and --print take a prompt, and - means standard input', () => {
		assert.strictEqual(ok(['-p', 'explain this']).prompt, 'explain this');
		assert.strictEqual(ok(['--print', 'x']).prompt, 'x');
		assert.strictEqual(ok(['-p', '-']).prompt, '-');
		assert.strictEqual(ok(['--print=hello world']).prompt, 'hello world');
	});

	test('a prompt that starts with a dash must be given with = so it is not read as an option', () => {
		assert.match(bad(['-p', '--mode']), /needs a prompt/);
		assert.strictEqual(ok(['--print=-x']).prompt, '-x');
	});

	test('modes, providers and models are checked', () => {
		assert.strictEqual(ok(['--mode', 'architect']).mode, 'architect');
		assert.strictEqual(ok(['--mode=debug']).mode, 'debug');
		assert.match(bad(['--mode', 'admin']), /must be one of: code, architect, debug/);
		assert.match(bad(['--mode']), /--mode must be one of/);
		assert.strictEqual(ok(['--provider', 'anthropic']).provider, 'anthropic');
		assert.match(bad(['--provider', 'x']), /must be one of: anthropic, openai-compatible/);
		assert.strictEqual(ok(['--model', ' claude-x ']).model, 'claude-x');
		assert.match(bad(['--model']), /needs a name/);
		assert.match(bad(['--model', '  ']), /needs a name/);
	});

	test('--provider mittr is refused with the editor-only message, in both spellings, and is not in the list of choices', () => {
		assert.match(bad(['--provider', 'mittr']), /sign-in is available in the editor only/i);
		assert.match(bad(['--provider=mittr']), /sign-in is available in the editor only/i);
		assert.match(bad(['serve', '--provider', 'mittr']), /sign-in is available in the editor only/i);
		assert.doesNotMatch(bad(['--provider', 'x']), /mittr/);
		assert.doesNotMatch(USAGE, /--provider anthropic\|openai-compatible\|mittr/);
	});

	test('flags', () => {
		const args = ok(['--trust', '--no-color', '-h', '-V']);
		assert.deepStrictEqual([args.trust, args.color, args.help, args.version], [true, false, true, true]);
	});

	test('an unknown option or a stray argument is an error, never ignored', () => {
		assert.match(bad(['--frobnicate']), /Unknown option: --frobnicate/);
		assert.match(bad(['-x']), /Unknown option: -x/);
		assert.match(bad(['hello']), /Unexpected argument: hello \(use -p/);
		assert.match(bad(['-p', 'ok', 'extra']), /Unexpected argument: extra/);
	});

	test('a very long bad argument is cut in the message', () => {
		assert.ok(bad(['--' + 'x'.repeat(500)]).length < 100);
	});
});

suite('Command line: serve', () => {
	test('serve is a command, with an optional port', () => {
		assert.strictEqual(ok(['serve']).command, 'serve');
		assert.strictEqual(ok(['serve']).port, undefined);
		assert.strictEqual(ok(['serve', '--port', '8765']).port, 8765);
		assert.strictEqual(ok(['serve', '--port=1']).port, 1);
		assert.strictEqual(ok(['serve', '--trust', '--mode', 'debug', '--provider', 'anthropic', '--model', 'm', '--no-color']).mode, 'debug');
	});

	test('a bad port is refused', () => {
		for (const port of ['0', '65536', '-1', 'abc', '80.5', '', '1e3', '999999', ' 80']) {
			assert.match(bad(['serve', `--port=${port}`]), /--port must be a number from 1 to 65535/, port);
		}
		assert.match(bad(['serve', '--port']), /--port must be/);
	});

	test('--port without serve, a prompt with serve, and any option to pick an address are refused', () => {
		assert.match(bad(['--port', '80']), /only for mittr serve/);
		assert.match(bad(['serve', '-p', 'hi']), /does not take a prompt/);
		for (const option of ['--host', '--bind', '--listen', '--address']) {
			assert.match(bad(['serve', option, '0.0.0.0']), /Unknown option/);
		}
		assert.match(bad(['serve', 'now']), /Unexpected argument/);
	});

	test('serve is a command only as the first word', () => {
		assert.match(bad(['--trust', 'serve']), /Unexpected argument: serve/);
	});
});
