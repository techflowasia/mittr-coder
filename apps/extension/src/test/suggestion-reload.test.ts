import * as assert from 'assert';
import * as vscode from 'vscode';
import { promises as fs } from 'fs';
import * as path from 'path';
import type { FetchFn } from '@mittr/core';
import { FakeProvider } from '@mittr/core/testing';
import { ChatController, KeyStore, MITTR_SESSION_SECRET, MittrCatalog, MittrSession, type MittrEnvironment } from '@mittr/host';
import { FakeSecrets } from '@mittr/host/testing';
import { ChatViewProvider, suggestionLog } from '../chat-view';
import type { MittrWiring } from '../mittr-auth';
import { settingsStore, suggestionPreference } from '../vscode-adapters';

/**
 * Task 3.2: the user saves `false` through the Settings path, signs in, and the window reloads. The sign-in and the
 * reload go through the real `ChatViewProvider`, the real VS Code settings adapters, and a real `MittrSession` over
 * in-memory secrets and a scripted server. Nothing is sent to a real server.
 *
 * What this file cannot cover: an eligible reply that triggers a suggestion request. The editor builds its provider
 * internally and offers no way to script a reply, so "no request after a reply" is checked at controller level
 * (packages/host/src/test/controller-suggestions.test.ts), where the provider is a fake.
 */

const ACCESS = 'access-token-under-test';
const REFRESH = 'refresh-token-under-test';

/** In-memory secret storage, where the session lives, as in the editor. */
function memorySecrets() {
	const store = new Map<string, string>();
	return {
		store,
		port: {
			get: async (name: string) => store.get(name),
			set: async (name: string, value: string) => void store.set(name, value),
			delete: async (name: string) => void store.delete(name),
		},
	};
}

/** Answers the sign-in exchange and the model catalog, and records the path of every call. */
function scriptedServer() {
	const paths: string[] = [];
	const fetch: FetchFn = async (input) => {
		const path = new URL(input).pathname;
		paths.push(path);
		if (path === '/auth/desktop/exchange') {
			return new Response(JSON.stringify({ accessToken: ACCESS, refreshToken: REFRESH, expiresAt: Date.now() + 3_600_000, subject: { userId: 'usr_1', displayName: 'Tester' } }), { status: 200 });
		}
		if (path === '/desktop/catalog') {
			return new Response(JSON.stringify({ models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] }), { status: 200 });
		}
		return new Response('{}', { status: 404 });
	};
	return { paths, fetch };
}

/** A `MittrWiring` over the given secrets and server, with no real network, clock, lock or browser. */
function wiringOver(secrets: ReturnType<typeof memorySecrets>, server: ReturnType<typeof scriptedServer>): MittrWiring {
	const environment = (): MittrEnvironment => 'dev';
	const session = new MittrSession({
		client: 'mittr-coder/test',
		secrets: secrets.port,
		fetch: server.fetch,
		clock: { now: () => Date.now(), sleep: async () => undefined },
		crypto: {
			randomHex: (length: number) => 'a'.repeat(length),
			sha256Base64Url: (text: string) => Buffer.from(text).toString('base64url'),
		},
		lock: { acquire: async () => async () => undefined },
		browser: { open: async () => true },
		environment,
		redirectUri: () => 'vscode://test.mittr-coder/auth/callback',
	});
	const catalog = new MittrCatalog({ session, fetch: server.fetch, environment });
	return { session, catalog, environment };
}

async function waitForOutput(root: string, expected: string): Promise<string> {
	async function files(dir: string): Promise<string[]> {
		const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
		const nested = await Promise.all(entries.map((entry) => {
			const name = path.join(dir, entry.name);
			return entry.isDirectory() ? files(name) : Promise.resolve(/\d+-Mittr Code\.log$/.test(entry.name) ? [name] : []);
		}));
		return nested.flat();
	}
	for (let attempt = 0; attempt < 100; attempt++) {
		for (const file of await files(root)) {
			const text = await fs.readFile(file, 'utf8');
			if (text.includes(expected)) { return text; }
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	throw new Error('The Mittr Code OutputChannel log did not contain the expected diagnostic');
}

suite('Suggestion output diagnostics', () => {
	test('controller writes a private-safe request diagnostic to a VS Code OutputChannel', async function () {
		this.timeout(10_000);
		const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
		assert.ok(workspace, 'the test runner provides an isolated workspace');
		const logRoot = path.join(path.dirname(workspace), 'profile', 'logs');
		const privateModel = 'private-model';
		const privateMessage = 'PRIVATE_USER_MESSAGE_8bd9';
		const privateReply = 'PRIVATE_ASSISTANT_REPLY_7acd '.repeat(4);
		const provider = new FakeProvider([[{ text: privateReply }], [{ text: 'PRIVATE_SUGGESTION_62fa' }]]);
		const view = new ChatViewProvider({} as vscode.ExtensionContext, new KeyStore(new FakeSecrets()));
		const controller = (view as unknown as { ensureController(): ChatController }).ensureController();
		// Script only the provider and preference; retain the real view's controller and log wiring.
		const deps = (controller as unknown as { deps: { suggestions: { enabled(): boolean }; resolveProvider: () => Promise<unknown> } }).deps;
		deps.suggestions = { enabled: () => true };
		deps.resolveProvider = async () => ({ ok: true, provider, apiKey: 'private-api-key' });
		try {
			await controller.handle({ type: 'set_model', provider: 'anthropic', model: privateModel });
			await controller.handle({ type: 'send', text: privateMessage });
			await new Promise<void>((resolve) => setImmediate(resolve));
			assert.strictEqual(provider.requests.length, 2, 'chat and suggestion requests were dispatched');
			assert.strictEqual(provider.requests[1].model, privateModel, 'the suggestion request uses the private model marker');
			const output = await waitForOutput(logRoot, 'Suggested next prompts request started.');
			assert.match(output, /\d{4}-\d\d-\d\dT[^\s]+ Suggested next prompts request started\./);
			for (const secret of [privateMessage, privateReply, 'PRIVATE_SUGGESTION_62fa', privateModel, 'private-api-key']) {
				assert.ok(!output.includes(secret));
			}
		} finally {
			view.dispose();
		}
	});

	test('forwards only fixed suggestion messages to the output writer', () => {
		const output: string[] = [];
		const write = (message: string) => output.push(message);
		suggestionLog('Suggested next prompts request started.', write);
		suggestionLog('Chat error: private conversation and credentials', write);
		suggestionLog('Suggested next prompts were unavailable.', write);
		assert.deepStrictEqual(output, ['Suggested next prompts request started.', 'Suggested next prompts were unavailable.']);
	});
});

suite('Suggested next prompts across sign-in and reload', function () {
	this.timeout(15_000);
	const config = () => vscode.workspace.getConfiguration('mittrCoder');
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

	/** One window: a chat view over the given secrets and server, wired the way the editor wires it. */
	function openWindow(secrets: ReturnType<typeof memorySecrets>, server: ReturnType<typeof scriptedServer>) {
		const mittr = wiringOver(secrets, server);
		const keys = new KeyStore(secrets.port, mittr.session);
		return new ChatViewProvider({} as vscode.ExtensionContext, keys, mittr);
	}

	test('an explicit false survives sign-in and a reload, and a workspace true does not override it', async function () {
		remember('suggestions.enabled');
		await config().update('suggestions.enabled', undefined, vscode.ConfigurationTarget.Global);
		await settingsStore().write('suggestions.enabled', false);
		if (vscode.workspace.workspaceFolders?.length) {
			await config().update('suggestions.enabled', true, vscode.ConfigurationTarget.Workspace).then(undefined, () => undefined);
		}
		assert.strictEqual(suggestionPreference(), false, 'the saved opt-out is read before sign-in');

		const secrets = memorySecrets();
		const server = scriptedServer();

		// Sign in from the first window: the browser is opened, then the callback completes the sign-in.
		const first = openWindow(secrets, server);
		await first.signIn();
		await first.completeSignIn('one-time-code');
		assert.ok(secrets.store.has(MITTR_SESSION_SECRET), 'the session is stored after sign-in');
		assert.strictEqual(suggestionPreference(), false, 'sign-in leaves the saved value as false');
		assert.deepStrictEqual(settingsStore().read('suggestions.enabled'), { value: false, overridden: false });

		// Reload: a new window over the same secrets and the same user configuration.
		const reloaded = openWindow(secrets, server);
		await reloaded.restorePendingApproval();
		assert.strictEqual(suggestionPreference(), false, 'reload leaves the saved value as false');
		assert.strictEqual(config().inspect<boolean>('suggestions.enabled')?.globalValue, false, 'the user-level value is still false');
		assert.deepStrictEqual(settingsStore().read('suggestions.enabled'), { value: false, overridden: false }, 'the Settings value is off');
		assert.ok(server.paths.includes('/auth/desktop/exchange'), 'the sign-in exchange reached the server');
	});
});
