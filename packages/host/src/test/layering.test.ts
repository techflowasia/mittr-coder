import * as assert from 'assert';
import * as fs from 'fs';
import { builtinModules } from 'module';
import * as path from 'path';

/**
 * The rule that makes this package reusable: nothing here knows about an editor, and only `src/node` knows about
 * Node. A host without VS Code (a CLI, a server) can then use everything outside `src/node` with its own adapters.
 */
const SRC = path.resolve(__dirname, '..', '..', 'src');
const BUILTINS = new Set(builtinModules.flatMap((name) => [name, `node:${name}`]));

function sourceFiles(dir: string): string[] {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name);
		return entry.isDirectory() ? sourceFiles(full) : entry.name.endsWith('.ts') ? [full] : [];
	});
}

/** Every module a file imports or requires, however it is written. */
export function importsOf(text: string): string[] {
	const found: string[] = [];
	const patterns = [/\bfrom\s+['"]([^'"]+)['"]/g, /\bimport\s+['"]([^'"]+)['"]/g, /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g, /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g];
	for (const pattern of patterns) {
		for (const match of text.matchAll(pattern)) {
			found.push(match[1]);
		}
	}
	return found;
}

const rel = (file: string) => path.relative(SRC, file).split(path.sep).join('/');
const isNodeLayer = (file: string) => rel(file).startsWith('node/');
const isTest = (file: string) => rel(file).startsWith('test/');
// This file spells out the module names it looks for, so it is not scanned.
const files = sourceFiles(SRC).filter((f) => !f.endsWith('.d.ts') && rel(f) !== 'test/layering.test.ts');

suite('Host package layering', () => {
	test('there are source files to check, in both layers', () => {
		assert.ok(files.some((f) => !isNodeLayer(f) && !isTest(f)), 'a ports-based layer exists');
		assert.ok(files.some(isNodeLayer), 'a node layer exists');
	});

	test('nothing in the package imports vscode', () => {
		const offenders = files.filter((f) => importsOf(fs.readFileSync(f, 'utf8')).some((m) => m === 'vscode' || m.startsWith('vscode/')));
		assert.deepStrictEqual(offenders.map(rel), []);
	});

	test('outside src/node, no file imports a Node built-in (tests may)', () => {
		const offenders: string[] = [];
		for (const file of files.filter((f) => !isNodeLayer(f) && !isTest(f))) {
			const bad = importsOf(fs.readFileSync(file, 'utf8')).filter((m) => BUILTINS.has(m));
			if (bad.length > 0) {
				offenders.push(`${rel(file)}: ${bad.join(', ')}`);
			}
		}
		assert.deepStrictEqual(offenders, []);
	});

	test('the import finder sees every way of importing', () => {
		const text = `import a from 'fs';\nimport * as b from "node:path";\nimport 'os';\nconst c = require('child_process');\nconst d = await import('vscode');\nexport { e } from 'module';`;
		assert.deepStrictEqual(importsOf(text).sort(), ['child_process', 'fs', 'module', 'node:path', 'os', 'vscode']);
	});
});
