import * as assert from 'node:assert';
import { test } from 'node:test';
import { IgnoreRules } from './ignore';

function rules(text: string, dir = ''): IgnoreRules {
	const r = new IgnoreRules();
	r.addFile(dir, text);
	return r;
}

// [pattern lines, path, isDirectory, expected ignored]
const cases: Array<[string, string, boolean, boolean]> = [
	// names, comments, blanks
	['dist', 'dist', true, true],
	['dist', 'dist', false, true],
	['dist', 'src/dist', true, true],
	['# comment\n\ndist', 'dist', true, true],
	['# dist', 'dist', true, false],
	['\\#file', '#file', false, true],
	// wildcards
	['*.log', 'a.log', false, true],
	['*.log', 'deep/er/a.log', false, true],
	['*.log', 'a.logx', false, false],
	['file?.txt', 'file1.txt', false, true],
	['file?.txt', 'file12.txt', false, false],
	['file[0-9].txt', 'file5.txt', false, true],
	['file[!0-9].txt', 'file5.txt', false, false],
	['file[!0-9].txt', 'filex.txt', false, true],
	// folder-only
	['build/', 'build', true, true],
	['build/', 'build', false, false],
	['build/', 'src/build', true, true],
	// anchoring
	['/root.txt', 'root.txt', false, true],
	['/root.txt', 'sub/root.txt', false, false],
	['docs/api', 'docs/api', true, true],
	['docs/api', 'x/docs/api', true, false],
	// ** forms
	['**/cache', 'a/b/cache', true, true],
	['**/cache', 'cache', true, true],
	['logs/**', 'logs/a/b.txt', false, true],
	['logs/**', 'logs', true, false],
	['a/**/z', 'a/z', false, true],
	['a/**/z', 'a/b/c/z', false, true],
	['a/**/z', 'b/z', false, false],
	// negation, last match wins
	['*.log\n!keep.log', 'keep.log', false, false],
	['*.log\n!keep.log', 'drop.log', false, true],
	['!keep.log\n*.log', 'keep.log', false, true],
	// a folder that is ignored hides everything inside, and cannot be re-included
	['vendor/', 'vendor/pkg/a.js', false, true],
	['vendor/\n!vendor/keep.js', 'vendor/keep.js', false, true],
	// case matters
	['Dist', 'dist', true, false],
	// .git is always hidden
	['', '.git', true, true],
	['', '.git/config', false, true],
	['', 'sub/.git/HEAD', false, true],
	['', 'src/app.ts', false, false],
];
for (const [lines, path, isDir, expected] of cases) {
	test(`rules ${JSON.stringify(lines)}: "${path}"${isDir ? ' (folder)' : ''} is ${expected ? 'ignored' : 'visible'}`, () => {
		assert.strictEqual(rules(lines).isIgnored(path, isDir), expected);
	});
}

test('a nested ignore file applies only inside its folder and overrides the root file', () => {
	const r = new IgnoreRules();
	r.addFile('', '*.tmp\n');
	r.addFile('pkg', '!important.tmp\nlocal.txt\n');
	assert.strictEqual(r.isIgnored('a.tmp', false), true);
	assert.strictEqual(r.isIgnored('pkg/a.tmp', false), true);
	assert.strictEqual(r.isIgnored('pkg/important.tmp', false), false);
	assert.strictEqual(r.isIgnored('important.tmp', false), true);
	assert.strictEqual(r.isIgnored('pkg/local.txt', false), true);
	assert.strictEqual(r.isIgnored('other/local.txt', false), false);
});

test('rules added in any order give the same result as shallow-first order', () => {
	const r = new IgnoreRules();
	r.addFile('pkg', '!important.tmp\n');
	r.addFile('', '*.tmp\n');
	assert.strictEqual(r.isIgnored('pkg/important.tmp', false), false);
});

test('Windows line endings and trailing spaces are tolerated', () => {
	const r = rules('dist \r\n*.log\r\n');
	assert.strictEqual(r.isIgnored('dist', true), true);
	assert.strictEqual(r.isIgnored('a.log', false), true);
});

test('documented limit: patterns from a global or info/exclude file are not read, so nothing is ignored without an ignore file', () => {
	const r = new IgnoreRules();
	assert.strictEqual(r.isIgnored('node_modules', true), false);
	assert.strictEqual(r.isIgnored('anything.log', false), false);
});

test('an unclosed bracket is treated literally', () => {
	assert.strictEqual(rules('a[b').isIgnored('a[b', false), true);
	assert.strictEqual(rules('a[b').isIgnored('ab', false), false);
});
