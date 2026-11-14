import * as assert from 'node:assert';
import { test } from 'node:test';
import { checkWorkspacePath } from './path';

const accepted: Array<[string, string]> = [
	['src/app.ts', 'src/app.ts'],
	['./src/app.ts', 'src/app.ts'],
	['src//app.ts', 'src/app.ts'],
	['src\\app.ts', 'src/app.ts'],
	['src/', 'src'],
	['  src/app.ts  ', 'src/app.ts'],
	['a/b/../c.ts', 'a/c.ts'],
	['a/./b', 'a/b'],
	['.env', '.env'],
];
for (const [input, expected] of accepted) {
	test(`accepts "${input}" as "${expected}"`, () => {
		assert.deepStrictEqual(checkWorkspacePath(input), { ok: true, path: expected });
	});
}

const refused: Array<[string, unknown, RegExp]> = [
	['parent escape', '../outside.txt', /outside the workspace/],
	['deeper escape', 'a/../../x', /outside the workspace/],
	['bare parent', '..', /outside the workspace/],
	['absolute posix', '/etc/hosts', /relative/],
	['absolute windows', 'C:\\Windows\\system32', /relative/],
	['unc style', '\\\\server\\share', /relative/],
	['home shortcut', '~/notes.txt', /relative/],
	['NUL byte', 'a\0b', /invalid character/],
	['empty', '', /required/],
	['only dots', './.', /required/],
	['not text', 5, /must be text/],
	['missing', undefined, /must be text/],
];
for (const [name, input, reason] of refused) {
	test(`refuses ${name}`, () => {
		const result = checkWorkspacePath(input);
		assert.strictEqual(result.ok, false);
		assert.match(result.ok ? '' : result.reason, reason);
	});
}

test('the empty path is the workspace root only when the caller allows it', () => {
	assert.deepStrictEqual(checkWorkspacePath('', { allowRoot: true }), { ok: true, path: '' });
	assert.deepStrictEqual(checkWorkspacePath('.', { allowRoot: true }), { ok: true, path: '' });
	assert.deepStrictEqual(checkWorkspacePath('a/..', { allowRoot: true }), { ok: true, path: '' });
	assert.strictEqual(checkWorkspacePath('../x', { allowRoot: true }).ok, false);
});
