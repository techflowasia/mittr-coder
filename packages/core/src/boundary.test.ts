import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';

// Guards the main design rule: core must stay host-agnostic.
test("core source never imports 'vscode'", () => {
	const srcDir = path.resolve(__dirname, '..', 'src');
	const offenders = fs
		.readdirSync(srcDir)
		.filter((f) => f.endsWith('.ts'))
		.filter((f) => /from\s+['"]vscode['"]|require\(\s*['"]vscode['"]\s*\)/.test(fs.readFileSync(path.join(srcDir, f), 'utf8')));
	assert.deepStrictEqual(offenders, []);
});
