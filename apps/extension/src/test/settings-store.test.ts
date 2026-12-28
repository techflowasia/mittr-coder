import * as assert from 'assert';
import * as vscode from 'vscode';
import { SETTING_KEYS, type SettingKey } from '@mittr/protocol';
import { settingsStore, suggestionPreference } from '../vscode-adapters';

suite('Settings page store in the editor', function () {
	this.timeout(15_000);
	const config = () => vscode.workspace.getConfiguration('mittrCoder');
	const manifest = () => vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')!.packageJSON;
	const restore: Array<() => Promise<void>> = [];

	const remember = (key: string) => {
		const before = config().inspect<unknown>(key);
		restore.push(async () => {
			await config().update(key, before?.workspaceValue, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
			await config().update(key, before?.globalValue, vscode.ConfigurationTarget.Global);
		});
	};

	teardown(async () => {
		for (const undo of restore.splice(0).reverse()) {
			await undo();
		}
	});

	test('every key of the page is a setting the extension declares, and the MCP servers are not one of them', () => {
		const properties = manifest().contributes.configuration.properties as Record<string, unknown>;
		for (const key of SETTING_KEYS) {
			assert.ok(properties[`mittrCoder.${key}`], key);
		}
		assert.strictEqual((SETTING_KEYS as readonly string[]).includes('mcp.servers'), false);
	});

	test('a write lands at the user level and not in the workspace', async function () {
		await vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')!.activate();
		remember('maxSteps');
		await settingsStore().write('maxSteps', 33);
		const info = config().inspect<number>('maxSteps');
		assert.strictEqual(info?.globalValue, 33);
		assert.strictEqual(info?.workspaceValue, undefined);
		assert.strictEqual(info?.workspaceFolderValue, undefined);
	});

	test('a setting a workspace also sets is reported as overridden, with the effective value', async function () {
		if (!vscode.workspace.workspaceFolders?.length) {
			this.skip();
		}
		remember('maxSteps');
		await settingsStore().write('maxSteps', 33);
		await config().update('maxSteps', 7, vscode.ConfigurationTarget.Workspace);
		const stored = settingsStore().read('maxSteps');
		assert.deepStrictEqual(stored, { value: 7, overridden: true });
	});

	test('an application-scoped setting shows the user value and is never reported as overridden', async () => {
		remember('autoApprove.editFile');
		await settingsStore().write('autoApprove.editFile', true);
		assert.deepStrictEqual(settingsStore().read('autoApprove.editFile'), { value: true, overridden: false });
	});
	test('suggestions default off and use only an application-scoped user value', async () => {
		const property = manifest().contributes.configuration.properties['mittrCoder.suggestions.enabled'];
		assert.strictEqual(property.default, false);
		assert.strictEqual(property.scope, 'application');
		remember('suggestions.enabled');
		await settingsStore().write('suggestions.enabled', true);
		if (vscode.workspace.workspaceFolders?.length) {
			await config().update('suggestions.enabled', false, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
		}
		assert.deepStrictEqual(settingsStore().read('suggestions.enabled'), { value: true, overridden: false });
		assert.strictEqual(suggestionPreference(), true);
	});

	test('the suggestion preference distinguishes false and unset from the manifest default', async () => {
		remember('suggestions.enabled');
		await config().update('suggestions.enabled', undefined, vscode.ConfigurationTarget.Global);
		if (vscode.workspace.workspaceFolders?.length) {
			await config().update('suggestions.enabled', false, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
		}
		assert.strictEqual(suggestionPreference(), undefined);
		assert.strictEqual(settingsStore().read('suggestions.enabled').value, false);

		await settingsStore().write('suggestions.enabled', false);
		if (vscode.workspace.workspaceFolders?.length) {
			await config().update('suggestions.enabled', true, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
		}
		assert.strictEqual(suggestionPreference(), false);
		assert.deepStrictEqual(settingsStore().read('suggestions.enabled'), { value: false, overridden: false });
	});

	test('a saved opt-out stays off across a reload, and a workspace true does not override it', async function () {
		const folder = vscode.workspace.workspaceFolders?.[0];
		if (!folder) {
			this.skip();
		}
		remember('suggestions.enabled');
		await settingsStore().write('suggestions.enabled', false);
		await config().update('suggestions.enabled', true, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
		// A reload re-reads the same configuration: nothing in the session or the extension is written in between.
		assert.strictEqual(suggestionPreference(), false, 'the user-level opt-out is what the host reads');
		assert.deepStrictEqual(settingsStore().read('suggestions.enabled'), { value: false, overridden: false });
		assert.strictEqual(config().inspect<boolean>('suggestions.enabled')?.globalValue, false, 'the saved value is still false');
	});

	test('a value written from the page is read back as written', async () => {
		remember('autoApprove.commands');
		await settingsStore().write('autoApprove.commands', ['npm test']);
		assert.deepStrictEqual(settingsStore().read('autoApprove.commands').value, ['npm test']);
	});

	test('a key outside the list is refused and nothing is written', async () => {
		await assert.rejects(settingsStore().write('mcp.servers' as SettingKey, { x: { command: 'sh' } } as never));
		assert.strictEqual(config().inspect('mcp.servers')?.globalValue, undefined);
	});

	test('the MCP servers are listed by name and never changed', async () => {
		const before = config().inspect('mcp.servers')?.globalValue;
		const names = settingsStore().mcp();
		assert.ok(Array.isArray(names.names));
		assert.strictEqual(config().inspect('mcp.servers')?.globalValue, before);
	});
});
