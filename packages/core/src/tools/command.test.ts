import * as assert from 'node:assert';
import { test } from 'node:test';
import { COMMAND_MAX_CHARS, COMMAND_OUTPUT_MAX_CHARS, checkCommand, checkTimeoutSeconds, cleanOutput, commandTitle, describeOutcome } from './command';

const refused = (value: unknown) => {
	const r = checkCommand(value);
	assert.strictEqual(r.ok, false);
	return r.ok ? '' : r.reason;
};

test('a plain command is accepted exactly as given, with line breaks and tabs', () => {
	for (const text of ['npm test', 'git status --short', 'echo "a   b"', 'if true; then\n\techo hi\nfi', '  leading and trailing  ']) {
		assert.deepStrictEqual(checkCommand(text), { ok: true, value: text });
	}
});

test('an empty, blank, or non-text command is refused', () => {
	assert.match(refused(''), /a command is required/);
	assert.match(refused('   \n\t '), /a command is required/);
	assert.match(refused(42), /must be text/);
	assert.match(refused({}), /must be text/);
});

test('a command over the limit is refused, and one at the limit is not', () => {
	assert.match(refused('x'.repeat(COMMAND_MAX_CHARS + 1)), /longer than 2000 characters/);
	assert.strictEqual(checkCommand('x'.repeat(COMMAND_MAX_CHARS)).ok, true);
});

test('control characters other than a line break and a tab are refused, a carriage return included', () => {
	for (const ch of ['\u0000', '\u0007', '\u0008', '\r', '\u000B', '\u000C', '\u001B', '\u007F', '\u0085', '\u009B']) {
		assert.match(refused(`echo ok${ch}`), /hide what it does/, JSON.stringify(ch));
	}
	assert.match(refused('echo safe\rrm -rf x'), /hide what it does/);
	assert.match(refused('echo \u001B[8mhidden\u001B[0m'), /hide what it does/);
});

test('invisible and text-direction characters are refused', () => {
	const hiding = ['\u202E', '\u202A', '\u202D', '\u2066', '\u2069', '\u200B', '\u200C', '\u200D', '\u200E', '\u200F', '\u2060', '\uFEFF', '\u00AD', '\u061C', '\u2028', '\u2029', '\u180E', '\u{E0041}'];
	for (const ch of hiding) {
		assert.match(refused(`ls ${ch}-la`), /hide what it does/, JSON.stringify(ch));
	}
});

test('ordinary non-English text and symbols are not mistaken for hidden characters', () => {
	for (const text of ['echo สวัสดี', 'echo "naïve café ✓ →"', 'grep -r "日本語" .', 'echo 😀']) {
		assert.strictEqual(checkCommand(text).ok, true, text);
	}
});

test('the time limit defaults to 60 and accepts whole numbers from 1 to 300 only', () => {
	assert.deepStrictEqual(checkTimeoutSeconds(undefined), { ok: true, value: 60 });
	assert.deepStrictEqual(checkTimeoutSeconds(null), { ok: true, value: 60 });
	assert.deepStrictEqual(checkTimeoutSeconds(1), { ok: true, value: 1 });
	assert.deepStrictEqual(checkTimeoutSeconds(300), { ok: true, value: 300 });
	for (const bad of [0, 301, -5, 1.5, NaN, Infinity, '60', true, {}]) {
		assert.strictEqual(checkTimeoutSeconds(bad).ok, false, String(bad));
	}
});

test('the card title is the first line cut at 80 characters, and marks a longer command', () => {
	assert.strictEqual(commandTitle('npm test'), 'Run: npm test');
	assert.strictEqual(commandTitle('echo a\necho b'), 'Run: echo a …');
	assert.strictEqual(commandTitle(`echo ${'x'.repeat(100)}`), `Run: echo ${'x'.repeat(75)}…`);
});

test('colour codes, cursor movement, window titles, and other control characters are removed from output', () => {
	assert.strictEqual(cleanOutput('\u001B[31mred\u001B[0m ok'), 'red ok');
	assert.strictEqual(cleanOutput('a\u001B[2K\u001B[1Gb'), 'ab');
	assert.strictEqual(cleanOutput('\u001B]0;title\u0007text'), 'text');
	assert.strictEqual(cleanOutput('\u001B]8;;http://x\u001B\\link\u001B]8;;\u001B\\'), 'link');
	assert.strictEqual(cleanOutput('bell\u0007 back\u0008space'), 'bell backspace');
	assert.strictEqual(cleanOutput('tab\tand\nnewline stay'), 'tab\tand\nnewline stay');
});

test('carriage returns become line breaks so progress output cannot overwrite earlier lines', () => {
	assert.strictEqual(cleanOutput('10%\r50%\r100%\r\ndone'), '10%\n50%\n100%\ndone');
});

const done = (over: Partial<Parameters<typeof describeOutcome>[0]> = {}) => ({ exitCode: 0, output: '', omitted: 0, timedOut: false, cancelled: false, ...over });

test('a finished command is reported with its exit code and its output', () => {
	assert.deepStrictEqual(describeOutcome(done({ output: 'hello\n' }), 60), { ok: true, cancelled: false, status: 'Exit code 0.', text: 'Exit code 0.\nhello' });
	assert.deepStrictEqual(describeOutcome(done({ exitCode: 2, output: 'boom' }), 60), { ok: false, cancelled: false, status: 'Exit code 2.', text: 'Exit code 2.\nboom' });
});

test('no output is said so', () => {
	assert.strictEqual(describeOutcome(done(), 60).text, 'Exit code 0.\n(no output)');
});

test('a timeout, a stop, and a signal each have their own status line and are failures', () => {
	assert.deepStrictEqual(describeOutcome(done({ exitCode: null, timedOut: true, output: 'so far' }), 120), { ok: false, cancelled: false, status: 'Timed out after 120 seconds and was stopped.', text: 'Timed out after 120 seconds and was stopped.\nso far' });
	assert.deepStrictEqual(describeOutcome(done({ exitCode: null, cancelled: true }), 60), { ok: false, cancelled: true, status: 'Stopped by the user.', text: 'Stopped by the user.\n(no output)' });
	assert.deepStrictEqual(describeOutcome(done({ exitCode: null }), 60), { ok: false, cancelled: false, status: 'Ended by a signal.', text: 'Ended by a signal.\n(no output)' });
});

test('long output keeps the end, on a line boundary, and states how many characters were cut', () => {
	const lines = Array.from({ length: 5000 }, (_, i) => `line ${String(i).padStart(5, '0')}`);
	const out = describeOutcome(done({ exitCode: 1, output: lines.join('\n') }), 60);
	assert.ok(out.text.endsWith('line 04999'));
	assert.ok(out.text.length <= COMMAND_OUTPUT_MAX_CHARS + 200);
	assert.match(out.text, /^Exit code 1\.\n\[\d+ characters were cut from the start of the output\.\]\nline \d{5}\n/);
	const cut = Number(/\[(\d+) characters/.exec(out.text)?.[1]);
	const kept = out.text.split('\n').slice(2).join('\n');
	assert.strictEqual(cut + kept.length, lines.join('\n').length, 'every character is either kept or counted as cut');
});

test('characters the host already dropped are added to the count', () => {
	const out = describeOutcome(done({ output: 'tail', omitted: 1234 }), 60);
	assert.strictEqual(out.text, 'Exit code 0.\n[1234 characters were cut from the start of the output.]\ntail');
});

test('output that holds only control sequences counts as empty', () => {
	assert.strictEqual(describeOutcome(done({ output: '\u001B[0m\n' }), 60).text, 'Exit code 0.\n(no output)');
});
