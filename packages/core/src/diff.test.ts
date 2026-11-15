import * as assert from 'node:assert';
import { test } from 'node:test';
import { DIFF_MAX_LINES, DIFF_MAX_LINE_CHARS, makeDiff } from './diff';

const kinds = (text: string, next: string): string[] => makeDiff(text, next).lines.map((l) => `${l.kind}:${l.text}`);

test('a one-line change shows the removed line, the added line, and the lines around them', () => {
	const diff = makeDiff('a\nb\nc\nd\ne', 'a\nb\nX\nd\ne');
	assert.deepStrictEqual(diff.lines.map((l) => `${l.kind}:${l.text}`), ['context:a', 'context:b', 'remove:c', 'add:X', 'context:d', 'context:e']);
	assert.deepStrictEqual([diff.added, diff.removed, diff.omitted], [1, 1, 0]);
});

test('more than three unchanged lines on a side are cut to three with a gap mark', () => {
	const old = ['1', '2', '3', '4', '5', 'old', '7', '8', '9', '10', '11'].join('\n');
	const next = old.replace('old', 'new');
	assert.deepStrictEqual(kinds(old, next), ['gap:', 'context:3', 'context:4', 'context:5', 'remove:old', 'add:new', 'context:7', 'context:8', 'context:9', 'gap:']);
});

test('a change at the very start and at the very end has no gap marks and no missing context', () => {
	assert.deepStrictEqual(kinds('a\nb', 'X\nb'), ['remove:a', 'add:X', 'context:b']);
	assert.deepStrictEqual(kinds('a\nb', 'a\nX'), ['context:a', 'remove:b', 'add:X']);
});

test('a multi-line change counts every line', () => {
	const diff = makeDiff('a\nb\nc\nd', 'a\nX\nY\nZ\nd');
	assert.deepStrictEqual([diff.removed, diff.added], [2, 3]);
	assert.deepStrictEqual(diff.lines.map((l) => l.kind), ['context', 'remove', 'remove', 'add', 'add', 'add', 'context']);
});

test('a new file is all additions', () => {
	const diff = makeDiff('', 'one\ntwo');
	assert.deepStrictEqual(diff.lines.map((l) => `${l.kind}:${l.text}`), ['add:one', 'add:two']);
	assert.deepStrictEqual([diff.added, diff.removed, diff.omitted], [2, 0, 0]);
});

test('a long change is cut at the line limit and says how many lines were left out', () => {
	const added = Array.from({ length: 500 }, (_, i) => `line ${i}`).join('\n');
	const diff = makeDiff('', added);
	assert.strictEqual(diff.lines.length, DIFF_MAX_LINES);
	assert.strictEqual(diff.added, 500);
	assert.strictEqual(diff.omitted, 500 - DIFF_MAX_LINES);
});

test('the cut counts context lines against the limit', () => {
	const old = ['a', 'b', 'c', 'd'].join('\n');
	const next = ['a', 'b', ...Array.from({ length: 400 }, (_, i) => `n${i}`), 'c', 'd'].join('\n');
	const diff = makeDiff(old, next);
	assert.ok(diff.lines.length <= DIFF_MAX_LINES);
	assert.strictEqual(diff.omitted, 400 - (DIFF_MAX_LINES - 4));
	assert.strictEqual(diff.lines[0].kind, 'context');
	assert.strictEqual(diff.lines[diff.lines.length - 1].text, 'd');
});

test('a very long line is shortened and flagged, a short one is not', () => {
	const diff = makeDiff('a', `a\n${'x'.repeat(DIFF_MAX_LINE_CHARS + 50)}\nshort`);
	const long = diff.lines.find((l) => l.text.startsWith('xxx'));
	assert.strictEqual(long?.text.length, DIFF_MAX_LINE_CHARS);
	assert.strictEqual(long?.shortened, true);
	assert.strictEqual(diff.lines.find((l) => l.text === 'short')?.shortened, undefined);
});

test('windows line endings stay in the text of each line', () => {
	const diff = makeDiff('a\r\nb\r\nc', 'a\r\nX\r\nc');
	assert.deepStrictEqual(diff.lines.map((l) => `${l.kind}:${JSON.stringify(l.text)}`), ['context:"a\\r"', 'remove:"b\\r"', 'add:"X\\r"', 'context:"c"']);
});

test('identical texts give an empty change', () => {
	const diff = makeDiff('a\nb', 'a\nb');
	assert.deepStrictEqual([diff.added, diff.removed, diff.omitted], [0, 0, 0]);
	assert.ok(diff.lines.every((l) => l.kind === 'context'));
});
