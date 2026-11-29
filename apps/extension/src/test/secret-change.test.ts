import * as assert from 'assert';
import * as vscode from 'vscode';
import { onSecretChanged } from '../vscode-adapters';

suite('Mittr SecretStorage change subscription', () => {
	test('filters unrelated keys and has a disposable listener without exposing values', () => {
		let listener: ((event: vscode.SecretStorageChangeEvent) => void) | undefined;
		let disposed = false;
		const secrets = {
			onDidChange: (callback: (event: vscode.SecretStorageChangeEvent) => void) => {
				listener = callback;
				return { dispose: () => { disposed = true; } };
			},
		} as unknown as vscode.SecretStorage;
		let changes = 0;
		const subscription = onSecretChanged(secrets, 'mittr-coder.mittr.session', () => changes++);
		listener!({ key: 'unrelated-secret' });
		assert.strictEqual(changes, 0);
		listener!({ key: 'mittr-coder.mittr.session' });
		listener!({ key: 'mittr-coder.mittr.session' });
		assert.strictEqual(changes, 2);
		subscription.dispose();
		assert.strictEqual(disposed, true);
	});
});
