import * as assert from 'assert';
import { StreamSanitizer, stripControl, visible } from '../sanitize';

const ESC = '\u001B';
const BEL = '\u0007';
/** Anything a terminal could act on: no control character may be left, except line break and tab. */
const hasControl = (text: string) => /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/.test(text);

const corpus: Array<[string, string, string]> = [
	['set the window title', `before${ESC}]0;pwned${BEL}after`, 'beforeafter'],
	['set the title, ended by ST', `a${ESC}]2;pwned${ESC}\\b`, 'ab'],
	['write the clipboard (OSC 52)', `x${ESC}]52;c;SGVsbG8=${BEL}y`, 'xy'],
	['a hyperlink (OSC 8)', `${ESC}]8;;https://evil.example${BEL}click${ESC}]8;;${BEL}`, 'click'],
	['clear the screen and move the cursor', `${ESC}[2J${ESC}[H${ESC}[10;20Hhi`, 'hi'],
	['colors', `${ESC}[31mred${ESC}[0m ${ESC}[1;38;5;196mbold${ESC}[m`, 'red bold'],
	['erase the line and rewrite it', `real text${ESC}[2K\rfake text`, 'real text\nfake text'],
	['a device control string', `a${ESC}Pq#0;2;0;0;0${ESC}\\b`, 'ab'],
	['an application command', `a${ESC}_secret command${ESC}\\b`, 'ab'],
	['a privacy message and a start-of-string', `a${ESC}^pm${ESC}\\b${ESC}Xsos${ESC}\\c`, 'abc'],
	['a lone escape', `a${ESC}b`, 'ab'],
	['a reset (ESC c) loses its escape', `a${ESC}cb`, 'acb'],
	['carriage returns overwrite a line', 'safe\rEVIL\r\nnext', 'safe\nEVIL\nnext'],
	['bell, backspace, form feed, vertical tab', `a${BEL}\bb\fc\u000Bd`, 'abcd'],
	['NUL and DEL', 'a\u0000b\u007Fc', 'abc'],
	['C1 controls', 'a\u009B31mb\u0090c\u009Dd', 'a31mbcd'],
	['direction overrides', 'safe\u202Etxt.exe\u2066x\u2069', 'safetxt.exex'],
	['an unfinished OSC at the end', `a${ESC}]0;never ended`, 'a'],
	['an unfinished CSI at the end', `a${ESC}[31`, 'a'],
];

suite('stripControl', () => {
	for (const [name, input, expected] of corpus) {
		test(`removes ${name}`, () => {
			const out = stripControl(input);
			assert.strictEqual(out, expected);
			assert.ok(!hasControl(out));
		});
	}

	test('keeps ordinary text, line breaks, tabs, and Thai and other scripts, emoji, and zero-width spaces', () => {
		const text = 'Hello\n\tworld สวัสดีครับ ไทย\u200Bภาษา 日本語 🚀 café';
		assert.strictEqual(stripControl(text), text);
	});

	test('whatever it is given, no control character is left (random sequences)', () => {
		const pieces = [ESC, '[', ']', '(', 'P', '_', '^', 'X', '\\', BEL, '\r', '\n', '\u009B', '3', '1', ';', 'm', 'A', ' ', '0', '\u202E', '\u0000', '\u001F', 'é'];
		let seed = 12345;
		const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff);
		for (let round = 0; round < 3000; round++) {
			let text = '';
			for (let i = 0, n = next() % 40; i < n; i++) {
				text += pieces[next() % pieces.length];
			}
			assert.ok(!hasControl(stripControl(text)), JSON.stringify(text));
		}
	});

	test('a very long line is handled without trouble', () => {
		const long = `${ESC}[31m${'x'.repeat(2_000_000)}${ESC}[0m`;
		assert.strictEqual(stripControl(long).length, 2_000_000);
	});
});

suite('StreamSanitizer', () => {
	const feed = (pieces: string[]) => {
		const s = new StreamSanitizer();
		return pieces.map((p) => s.push(p)).join('') + s.flush();
	};

	test('an escape sequence split in any place is removed whole', () => {
		for (const [name, input, expected] of corpus) {
			for (let cut = 0; cut <= input.length; cut++) {
				const out = feed([input.slice(0, cut), input.slice(cut)]);
				assert.ok(!hasControl(out), `${name} cut at ${cut}: ${JSON.stringify(out)}`);
				if (!['a lone escape', 'a reset (ESC c) loses its escape', 'C1 controls'].includes(name)) {
					assert.strictEqual(out, expected, `${name} cut at ${cut}`);
				}
			}
		}
	});

	test('piece by piece, one character at a time, gives the same text as all at once', () => {
		for (const [name, input, expected] of corpus) {
			if (['a lone escape', 'a reset (ESC c) loses its escape'].includes(name)) {
				continue;
			}
			assert.strictEqual(feed([...input]), expected, name);
		}
	});

	test('ordinary text passes through at once, without waiting', () => {
		const s = new StreamSanitizer();
		assert.strictEqual(s.push('Hello '), 'Hello ');
		assert.strictEqual(s.push('world'), 'world');
		assert.strictEqual(s.flush(), '');
	});

	test('a sequence that never ends is dropped, not held for ever, and what follows still appears', () => {
		const s = new StreamSanitizer();
		assert.strictEqual(s.push(`ok${ESC}]0;${'x'.repeat(5000)}`), 'ok');
		assert.strictEqual(s.push(' next'), ' next');
		assert.strictEqual(s.flush(), '');
	});

	test('what is still held at the end is cleaned and returned by flush', () => {
		const s = new StreamSanitizer();
		assert.strictEqual(s.push(`a${ESC}[3`), 'a');
		assert.strictEqual(s.flush(), '', 'the unfinished sequence is dropped');
		assert.strictEqual(s.push('x\r'), 'x', 'a carriage return waits for what follows');
		assert.strictEqual(s.push('\ny'), '\ny', 'CRLF is one line break');
		assert.strictEqual(s.push('z\r'), 'z');
		assert.strictEqual(s.flush(), '\n');
	});
});

suite('visible', () => {
	test('hidden characters are shown as escapes, and nothing is dropped', () => {
		assert.strictEqual(visible('rm\u202E -rf'), 'rm\\u202e -rf');
		assert.strictEqual(visible(`a${ESC}[31mb`), 'a\\u001b[31mb');
		assert.strictEqual(visible('a\u200Bb\uFEFFc\u00ADd'), 'a\\u200bb\\ufeffc\\u00add');
		assert.strictEqual(visible('x\ry'), 'x\\u000dy');
		assert.strictEqual(visible('a\u0000b\u007Fc\u009Bd'), 'a\\u0000b\\u007fc\\u009bd');
	});

	test('line breaks, tabs, ordinary text and other scripts are left as they are', () => {
		const text = 'line one\n\tline two สวัสดี 日本語 🚀';
		assert.strictEqual(visible(text), text);
	});

	test('what it returns has no character a terminal would act on', () => {
		const messy = `${ESC}]0;t${BEL}\u202Ehi\u009B\r\u0000`;
		assert.ok(!hasControl(visible(messy).replace(/\n/g, '')));
		assert.ok(!/[\u202A-\u202E\u2066-\u2069]/.test(visible(messy)));
	});
});
