import * as assert from 'assert';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ALLOWED_FILES, inspectTarball } from '../package-check';

let dir: string;
setup(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-pkgcheck-'));
});
teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

/** A tarball with the given files under `package/`, as `npm pack` makes one. */
function tarball(files: Record<string, string>): string {
	const root = path.join(dir, 'tree');
	for (const [name, text] of Object.entries(files)) {
		const file = path.join(root, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, text);
	}
	const out = path.join(dir, 'x.tgz');
	execFileSync('tar', ['-czf', out, '-C', root, 'package']);
	return out;
}

const description = (extra: Record<string, unknown> = {}) => JSON.stringify({ name: 'mittr', version: '0.5.0', private: true, bin: { mittr: 'bin/mittr.js' }, ...extra });
const good = (): Record<string, string> => ({
	'package/package.json': description(),
	'package/README.md': '# mittr',
	'package/bin/mittr.js': '#!/usr/bin/env node\n',
	'package/web/index.html': '<!DOCTYPE html>',
	'package/web/index.js': '',
	'package/web/index.css': '',
});

suite('The installable package check', () => {
	test('a package with exactly the allowed files and a plain description passes', () => {
		assert.deepStrictEqual(inspectTarball(tarball(good())), []);
		assert.strictEqual(ALLOWED_FILES.length, 6);
	});

	test('an extra file is rejected and named (a key, a test, a source map, a config)', () => {
		for (const extra of ['package/.env', 'package/bin/mittr.js.map', 'package/src/a.ts', 'package/web/secret.txt']) {
			const problems = inspectTarball(tarball({ ...good(), [extra]: 'x' }));
			assert.ok(problems.some((p) => p.includes(extra.replace('package/', 'package/')) && /must not be/.test(p)), `${extra}: ${problems}`);
		}
	});

	test('a missing file is rejected and named', () => {
		const files = good();
		delete files['package/web/index.html'];
		assert.ok(inspectTarball(tarball(files)).some((p) => /package\/web\/index\.html is missing/.test(p)));
	});

	test('anything that could run or fetch at install is rejected: scripts and every kind of dependency', () => {
		for (const [key, value] of [['scripts', { postinstall: 'node x.js' }], ['dependencies', { left: '1.0.0' }], ['optionalDependencies', { a: '1' }], ['bundledDependencies', ['a']], ['peerDependencies', { a: '1' }], ['devDependencies', { a: '1' }]] as const) {
			const problems = inspectTarball(tarball({ ...good(), 'package/package.json': description({ [key]: value }) }));
			assert.ok(problems.some((p) => p.includes(`"${key}"`)), `${key}: ${problems}`);
		}
	});

	test('the name and the private mark are checked', () => {
		assert.ok(inspectTarball(tarball({ ...good(), 'package/package.json': description({ name: 'other' }) })).some((p) => /not named mittr/.test(p)));
		assert.ok(inspectTarball(tarball({ ...good(), 'package/package.json': description({ private: false }) })).some((p) => /not marked private/.test(p)));
	});
});
