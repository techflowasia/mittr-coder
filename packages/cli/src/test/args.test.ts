import * as assert from 'assert';
import { parseArgs } from '../args';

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
