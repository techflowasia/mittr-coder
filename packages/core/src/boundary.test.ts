import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';

function sourceFiles(dir: string): string[] {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			return sourceFiles(full);
		}
		return entry.name.endsWith('.ts') ? [full] : [];
	});
}

// Guards the main design rule: core must stay host-agnostic.
test("core source never imports 'vscode'", () => {
	const srcDir = path.resolve(__dirname, '..', 'src');
	const offenders = sourceFiles(srcDir).filter(
		(f) => path.basename(f) !== 'boundary.test.ts' && /from\s+['"]vscode['"]|require\(\s*['"]vscode['"]\s*\)/.test(fs.readFileSync(f, 'utf8'))
	);
	assert.deepStrictEqual(offenders, []);
});
