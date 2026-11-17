import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

const versionOf = (file: string): string => (JSON.parse(fs.readFileSync(file, 'utf8')) as { version: string }).version;

suite('Release version', () => {
	// dist/test/version.test.js -> packages/cli/package.json and apps/extension/package.json
	const cli = path.resolve(__dirname, '..', '..', 'package.json');
	const extension = path.resolve(__dirname, '..', '..', '..', '..', 'apps', 'extension', 'package.json');

	test('the command and the extension have the same version, so one release carries both files', () => {
		const a = versionOf(cli);
		const b = versionOf(extension);
		assert.strictEqual(a, b, `packages/cli is ${a} but apps/extension is ${b}; bump both together`);
	});

	test('it is a plain release number', () => {
		assert.match(versionOf(cli), /^\d+\.\d+\.\d+$/);
	});
});
