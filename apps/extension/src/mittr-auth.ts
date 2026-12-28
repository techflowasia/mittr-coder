import * as path from 'path';
import * as vscode from 'vscode';
import type { FetchFn } from '@mittr/core';
import { FileLock, MittrCatalog, MittrSession, nodeCrypto, readMittrEnvironment, systemClock, type BrowserPort, type MittrEnvironment } from '@mittr/host';
import { secretsAdapter } from './vscode-adapters';

export const SIGN_IN_COMMAND = 'mittr-coder.signIn';
export const SIGN_OUT_COMMAND = 'mittr-coder.signOut';
/** The path Mittr sends the browser back to. Anything else arriving at the editor's address is not ours. */
export const AUTH_CALLBACK_PATH = '/auth/callback';

/**
 * `<editor scheme>://<publisher>.<name>/auth/callback`, for example `vscode://techflowasia.mittr-coder/auth/callback`. The
 * server accepts only an exact entry, so this must match what is on its allowlist, one entry per editor scheme.
 */
export function redirectUriFor(scheme: string, extensionId: string): string {
	return `${scheme}://${extensionId.toLowerCase()}${AUTH_CALLBACK_PATH}`;
}

/**
 * The code in an address the editor was opened with, or undefined when the address is not the sign-in callback. A
 * callback with no usable code gives `{ code: undefined }`: it is ours, but there is nothing to exchange. Nothing else is
 * read from the address (not the fragment, not other parameters).
 */
export function parseAuthCallback(uri: { path: string; query: string }): { code: string | undefined } | undefined {
	if (uri.path !== AUTH_CALLBACK_PATH) {
		return undefined;
	}
	const codes = new URLSearchParams(uri.query).getAll('code');
	return { code: codes.length === 1 && codes[0] ? codes[0] : undefined };
}

/** Opens addresses in the system browser. */
export const browserAdapter: BrowserPort = {
	async open(url: string): Promise<boolean> {
		try {
			return await vscode.env.openExternal(vscode.Uri.parse(url, true));
		} catch {
			return false;
		}
	},
};

/** The environment from the user's own settings. A workspace value is ignored (the setting is also application scope). */
export function currentEnvironment(): MittrEnvironment {
	return readMittrEnvironment((key) => vscode.workspace.getConfiguration('mittrCoder').inspect(key));
}

export interface MittrWiring {
	session: MittrSession;
	catalog: MittrCatalog;
	environment: () => MittrEnvironment;
	controller?: { handle(message: { type: 'mittr_session_changed' }): Promise<void> };
}

let output: vscode.OutputChannel | undefined;

/** The "Mittr Code" output channel, created on first use. Sign-in diagnostics go here, never a token or a code. */
export function log(message: string): void {
	output ??= vscode.window.createOutputChannel('Mittr Code');
	output.appendLine(`${new Date().toISOString()} ${message}`);
}

export function mittrClient({ name, version }: { name: string; version: string }): string {
	return `${name}/${version}`;
}

/** The sign-in for this window. All windows share the secret and one lock file in the global storage folder. */
export function createMittrWiring(context: vscode.ExtensionContext): MittrWiring {
	const fetchFn: FetchFn = (input, init) => fetch(input, init);
	const session = new MittrSession({
		client: mittrClient(context.extension.packageJSON),
		secrets: secretsAdapter(context.secrets),
		fetch: fetchFn,
		clock: systemClock,
		crypto: nodeCrypto,
		lock: new FileLock(path.join(context.globalStorageUri.fsPath, 'mittr-refresh.lock')),
		browser: browserAdapter,
		environment: currentEnvironment,
		redirectUri: () => redirectUriFor(vscode.env.uriScheme, context.extension.id),
		log,
	});
	const catalog = new MittrCatalog({ session, fetch: fetchFn, environment: currentEnvironment });
	return { session, catalog, environment: currentEnvironment };
}
