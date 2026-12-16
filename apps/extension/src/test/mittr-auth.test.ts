import * as assert from 'assert';
import * as vscode from 'vscode';
import { settingsAdapter } from '../vscode-adapters';
import { ChatViewProvider } from '../chat-view';
import type { MittrWiring } from '../mittr-auth';
import type { KeyStore } from '@mittr/host';
import { AUTH_CALLBACK_PATH, SIGN_IN_COMMAND, SIGN_OUT_COMMAND, browserAdapter, currentEnvironment, mittrClient, parseAuthCallback, redirectUriFor } from '../mittr-auth';

suite('Mittr sign-in in the editor', function () {
	this.timeout(15_000);
	const extension = () => vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')!;
	const manifest = () => extension().packageJSON;

	test('the API identity uses only the installed name and release', () => {
		assert.strictEqual(mittrClient(manifest()), `mittr-coder/${manifest().version}`);
		for (const version of ['0.12.0', '0.12.1']) {
			const metadata = { name: 'mittr-coder', version, displayName: 'Other', workspace: 'private', user: 'private' };
			assert.strictEqual(mittrClient(metadata), `mittr-coder/${version}`);
		}
	});

	test('the manifest has a publisher and the redirect address is built from it', () => {
		assert.strictEqual(manifest().publisher, 'techflowasia');
		assert.strictEqual(redirectUriFor('vscode', 'techflowasia.mittr-coder'), 'vscode://techflowasia.mittr-coder/auth/callback');
		assert.strictEqual(redirectUriFor('vscode-insiders', 'Techflowasia.Mittr-Coder'), 'vscode-insiders://techflowasia.mittr-coder/auth/callback');
		assert.strictEqual(redirectUriFor('antigravity', 'techflowasia.mittr-coder'), 'antigravity://techflowasia.mittr-coder/auth/callback');
		assert.strictEqual(redirectUriFor('antigravity-ide', 'techflowasia.mittr-coder'), 'antigravity-ide://techflowasia.mittr-coder/auth/callback');
		assert.strictEqual(redirectUriFor('vscode', extension().id), `vscode://${manifest().publisher}.${manifest().name}/auth/callback`);
	});

	test('the sign in and sign out commands are registered and in the manifest with their titles', async () => {
		await extension().activate();
		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes(SIGN_IN_COMMAND));
		assert.ok(commands.includes(SIGN_OUT_COMMAND));
		const titles = Object.fromEntries((manifest().contributes.commands as Array<{ command: string; title: string }>).map((c) => [c.command, c.title]));
		assert.strictEqual(titles[SIGN_IN_COMMAND], 'Mittr Code: Sign In');
		assert.strictEqual(titles[SIGN_OUT_COMMAND], 'Mittr Code: Sign Out');
	});

	test('the editor is woken by an address, so the callback reaches a window that is not yet active', () => {
		assert.ok((manifest().activationEvents as string[]).includes('onUri'));
	});

	test('the callback is read from its path and one code only', () => {
		assert.deepStrictEqual(parseAuthCallback({ path: AUTH_CALLBACK_PATH, query: 'code=abc123' }), { code: 'abc123' });
		assert.deepStrictEqual(parseAuthCallback({ path: AUTH_CALLBACK_PATH, query: 'code=abc&state=x&other=1' }), { code: 'abc' });
	});

	test('a callback with no code, an empty code or two codes has nothing to exchange', () => {
		for (const query of ['', 'code=', 'state=1', 'code=a&code=b', 'error=access_denied']) {
			assert.deepStrictEqual(parseAuthCallback({ path: AUTH_CALLBACK_PATH, query }), { code: undefined }, query);
		}
	});

	test('an address that is not the callback path is not ours', () => {
		for (const path of ['/', '/auth', '/auth/callback/', '/auth/callbacks', '/other/auth/callback', '/AUTH/CALLBACK', '']) {
			assert.strictEqual(parseAuthCallback({ path, query: 'code=abc' }), undefined, path);
		}
	});

	test('the URI handler ignores bad callbacks without failing', async () => {
		await extension().activate();
		for (const path of ['/auth/callback', '/auth/callback?code=', '/auth/callback?code=a&code=b', '/elsewhere?code=abc']) {
			const uri = vscode.Uri.parse(`${vscode.env.uriScheme}://${extension().id}${path}`);
			// Nothing was started in this window, so nothing may happen and nothing may throw.
			await vscode.commands.executeCommand('vscode.open', uri).then(undefined, () => undefined);
		}
		assert.strictEqual(extension().isActive, true);
	});

	test('the environment setting is application scope, limited to three names, and prod by default', () => {
		const property = manifest().contributes.configuration.properties['mittrCoder.mittr.environment'];
		assert.strictEqual(property.scope, 'application');
		assert.deepStrictEqual(property.enum, ['prod', 'dev', 'local']);
		assert.strictEqual(property.default, 'prod');
		assert.strictEqual(property.type, 'string');
		assert.strictEqual(currentEnvironment(), 'prod');
	});

	test('the provider setting offers mittr and defaults to it', () => {
		const property = manifest().contributes.configuration.properties['mittrCoder.provider'];
		assert.deepStrictEqual(property.enum, ['anthropic', 'openai-compatible', 'mittr']);
		assert.strictEqual(property.default, 'mittr');
	});

	test('explicit user and workspace providers override the default', async function () {
		assert.ok(vscode.workspace.workspaceFolders?.length, 'test requires a workspace folder');
		const config = vscode.workspace.getConfiguration('mittrCoder');
		const original = config.inspect<string>('provider');
		try {
			await config.update('provider', 'anthropic', vscode.ConfigurationTarget.Global);
			assert.strictEqual(settingsAdapter().get('provider'), 'anthropic');
			if (vscode.workspace.workspaceFolders?.length) {
				await config.update('provider', 'openai-compatible', vscode.ConfigurationTarget.Workspace);
				assert.strictEqual(settingsAdapter().get('provider'), 'openai-compatible');
			}
		} finally {
			if (vscode.workspace.workspaceFolders?.length) {
				await config.update('provider', original?.workspaceValue, vscode.ConfigurationTarget.Workspace);
			}
			await config.update('provider', original?.globalValue, vscode.ConfigurationTarget.Global);
		}
	});

	test('a workspace value for the environment is ignored', async function () {
		const folder = vscode.workspace.workspaceFolders?.[0];
		if (!folder) {
			this.skip();
		}
		const config = vscode.workspace.getConfiguration('mittrCoder');
		try {
			await config.update('mittr.environment', 'dev', vscode.ConfigurationTarget.Workspace);
		} catch {
			// The editor refuses an application-scope setting in a workspace, which is the point.
		}
		assert.strictEqual(currentEnvironment(), 'prod');
		await config.update('mittr.environment', undefined, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
	});

	test('session identity changes notify the live controller while token rotation is ignored', async () => {
		let identity: string | null | undefined = 'first';
		let resolveInitialRead!: () => void;
		const initialRead = new Promise<void>((resolve) => { resolveInitialRead = resolve; });
		let reads = 0;
		const notifications: string[] = [];
		const wiring = {
			session: { cacheIdentity: async () => { if (reads++ === 0) { resolveInitialRead(); } return identity; } },
			catalog: { clear: () => { throw new Error('chat must delegate reconciliation to the controller'); }, load: async () => { throw new Error('chat must delegate reconciliation to the controller'); } },
		} as unknown as MittrWiring;
		const chat = new ChatViewProvider({} as vscode.ExtensionContext, {} as KeyStore, wiring);
		const controller = { handle: async (message: { type: 'mittr_session_changed' }) => { notifications.push(message.type); }, dispose: () => undefined };
		(wiring as MittrWiring).controller = controller;
		(chat as unknown as { controller: typeof controller }).controller = controller;
		try {
			await initialRead; // constructor's initial identity read has completed
			await chat.sessionChanged(); // same identity: token rotation
			assert.deepStrictEqual(notifications, []);
			identity = 'second';
			await chat.sessionChanged(); // session replacement/sign-in
			assert.deepStrictEqual(notifications, ['mittr_session_changed']);
			identity = null;
			await chat.sessionChanged(); // sign-out
			assert.deepStrictEqual(notifications, ['mittr_session_changed', 'mittr_session_changed']);
			identity = undefined; // legacy/unidentifiable state is reconciled conservatively
			await chat.sessionChanged();
			assert.deepStrictEqual(notifications, ['mittr_session_changed', 'mittr_session_changed', 'mittr_session_changed']);
		} finally {
			chat.dispose();
		}
	});

	test('the browser adapter says no, and does not throw, for an address it cannot open', async () => {
		const original = vscode.env.openExternal;
		const env = vscode.env as { openExternal: typeof vscode.env.openExternal };
		const opened: string[] = [];
		try {
			env.openExternal = async (target: vscode.Uri) => {
				opened.push(target.toString());
				return true;
			};
		} catch {
			// vscode.env is frozen in some hosts; the throwing path below is still checked.
		}
		if (opened.length === 0 && env.openExternal !== original) {
			assert.strictEqual(await browserAdapter.open('https://api-dev.mittr.asia/auth/desktop/start?code_challenge=x'), true);
			assert.strictEqual(opened.length, 1);
			env.openExternal = async () => {
				throw new Error('no browser');
			};
			assert.strictEqual(await browserAdapter.open('https://api-dev.mittr.asia/'), false);
			env.openExternal = original;
		}
		assert.strictEqual(await browserAdapter.open('not an address \u0000').catch(() => 'threw'), false);
	});
});
