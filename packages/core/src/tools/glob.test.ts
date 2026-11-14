import * as assert from 'node:assert';
import { test } from 'node:test';
import { matchesGlob } from './glob';

const cases: Array<[string, string, boolean]> = [
	// a glob without a slash matches the file name at any depth
	['*.ts', 'a.ts', true],
	['*.ts', 'src/a/b.ts', true],
	['*.ts', 'src/a.tsx', false],
	['a?.ts', 'ab.ts', true],
	['a?.ts', 'abc.ts', false],
	// a glob with a slash is matched against the whole path
	['src/*.ts', 'src/a.ts', true],
	['src/*.ts', 'src/x/a.ts', false],
	['src/**/*.ts', 'src/a.ts', true],
	['src/**/*.ts', 'src/x/y/a.ts', true],
	['src/**/*.ts', 'lib/a.ts', false],
	['**/test/*.ts', 'test/a.ts', true],
	['**/test/*.ts', 'a/b/test/a.ts', true],
	['src/**', 'src/a/b/c.txt', true],
	['docs/*.md', 'docs/a.md', true],
	// regex characters in a glob are literal
	['a+b.ts', 'a+b.ts', true],
	['a.ts', 'axts', false],
	['(x).ts', '(x).ts', true],
	// documented as unsupported: braces and sets are literal
	['*.{ts,js}', 'a.ts', false],
	['*.{ts,js}', 'a.{ts,js}', true],
	['[ab].ts', 'a.ts', false],
	['[ab].ts', '[ab].ts', true],
];
for (const [glob, path, expected] of cases) {
	test(`glob "${glob}" ${expected ? 'matches' : 'does not match'} "${path}"`, () => {
		assert.strictEqual(matchesGlob(glob, path), expected);
	});
}
