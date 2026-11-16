import * as assert from 'assert';
import * as vscode from 'vscode';
import { resolveContextWindow, resolveMaxSteps } from '@mittr/host';
import { settingsAdapter } from '../vscode-adapters';

suite('Context window setting', () => {
	test('the manifest contributes mittrCoder.contextWindow with default 100000 and a minimum of 4000, and the adapter reads the default', () => {
		const extension = vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder');
		const property = extension?.packageJSON.contributes.configuration.properties['mittrCoder.contextWindow'];
		assert.deepStrictEqual([property.type, property.default, property.minimum], ['integer', 100000, 4000]);
		assert.match(property.markdownDescription, /75%/);
		assert.match(property.markdownDescription, /one extra request/);
		assert.match(property.markdownDescription, /You are told every time/);
		assert.strictEqual(resolveContextWindow(settingsAdapter()), 100_000);
	});
});

suite('Agent configuration', () => {
	test('the manifest contributes mittrCoder.maxSteps with default 25 and a minimum of 1, and the adapter reads it', () => {
		const inspected = vscode.workspace.getConfiguration('mittrCoder').inspect<number>('maxSteps');
		assert.strictEqual(inspected?.defaultValue, 25);
		assert.strictEqual(settingsAdapter().getNumber('maxSteps') !== undefined, true);
		assert.strictEqual(resolveMaxSteps(settingsAdapter()), 25);
		const extension = vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder');
		const property = extension?.packageJSON.contributes.configuration.properties['mittrCoder.maxSteps'];
		assert.deepStrictEqual([property.type, property.default, property.minimum], ['integer', 25, 1]);
	});

	test('the adapter returns undefined for a setting that is not a number', () => {
		assert.strictEqual(settingsAdapter().getNumber('provider'), undefined);
	});
});
