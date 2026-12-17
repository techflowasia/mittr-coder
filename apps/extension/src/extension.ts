import * as vscode from 'vscode';
import {
	CLEAR_API_KEY_COMMAND,
	ChatViewProvider,
	EXPLAIN_SELECTION_COMMAND,
	FIX_SELECTION_COMMAND,
	OPEN_CHAT_COMMAND,
	SET_API_KEY_COMMAND,
	VIEW_ID,
	type ChatViewState,
} from './chat-view';
import { KeyStore, MITTR_SESSION_SECRET, runClearKeyFlow, runSetKeyFlow } from '@mittr/host';
import { SIGN_IN_COMMAND, SIGN_OUT_COMMAND, createMittrWiring, parseAuthCallback } from './mittr-auth';
import { keyPrompt, onSecretChanged, secretsAdapter } from './vscode-adapters';
import { startChat } from './chat-startup';

export const HELLO_WORLD_COMMAND = 'mittr-coder.hello';
export { CLEAR_API_KEY_COMMAND, EXPLAIN_SELECTION_COMMAND, FIX_SELECTION_COMMAND, OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND, SIGN_IN_COMMAND, SIGN_OUT_COMMAND };

// Called when the extension is activated (first time a command is executed)
export interface ExtensionApi {
	/** Read-only facts about the chat view, for tests. */
	chatView: ChatViewState;
}

export function activate(context: vscode.ExtensionContext): ExtensionApi {
	console.log('Extension "mittr-coder" is now active!');

	const mittr = createMittrWiring(context);
	const keys = new KeyStore(secretsAdapter(context.secrets), mittr.session);
	const chat = new ChatViewProvider(context, keys, mittr);

	context.subscriptions.push(
		chat,
		vscode.commands.registerCommand(SIGN_IN_COMMAND, () => chat.signIn()),
		vscode.commands.registerCommand(SIGN_OUT_COMMAND, () => chat.signOut()),
		// The browser returns here after sign-in. Only the callback path with a pending sign-in in this window does anything.
		vscode.window.registerUriHandler({
			handleUri(uri) {
				const callback = parseAuthCallback(uri);
				if (callback) {
					void chat.completeSignIn(callback.code);
				}
			},
		}),
		// Another window signed in, signed out or refreshed: follow it.
		onSecretChanged(context.secrets, MITTR_SESSION_SECRET, () => void chat.sessionChanged()),
		// The chat keeps its page while hidden, so scrolling and open lists survive switching sidebar views.
		vscode.window.registerWebviewViewProvider(VIEW_ID, chat, { webviewOptions: { retainContextWhenHidden: true } }),
		vscode.commands.registerCommand(HELLO_WORLD_COMMAND, async () => {
			const name = await vscode.window.showInputBox({
				prompt: 'What is your name?',
				placeHolder: 'Developer'
			});

			if (!name) {return;}

			vscode.window.showInformationMessage(`Hello ${name} from Mittr Coder!`);
		}),
		vscode.commands.registerCommand(OPEN_CHAT_COMMAND, () => chat.focus()),
		// Editor quick actions: the editor they ran in is captured as it is now. Nothing is sent until the user sends.
		// A plain command, not a text-editor command, so no (empty) edit is ever applied to the document.
		vscode.commands.registerCommand(EXPLAIN_SELECTION_COMMAND, (target?: unknown) => chat.quickAction('explain', invokingEditor(target))),
		vscode.commands.registerCommand(FIX_SELECTION_COMMAND, (target?: unknown) => chat.quickAction('fix', invokingEditor(target))),
		vscode.commands.registerCommand(SET_API_KEY_COMMAND, async () => {
			await runSetKeyFlow(keys, keyPrompt);
			chat.refresh();
		}),
		vscode.commands.registerCommand(CLEAR_API_KEY_COMMAND, async () => {
			await runClearKeyFlow(keys, keyPrompt);
			chat.refresh();
		})
	);
	void startChat({
		restore: () => chat.restorePendingApproval(),
		open: () => chat.focus(),
		warn: (message) => void vscode.window.showWarningMessage(message),
		log: (message, error) => console.error(message, error),
	});
	return { chatView: chat.state() };
}

/**
 * The editor a quick action was run in. The editor's right-click menu passes the document's URI; the Command Palette
 * passes nothing. The active editor is used when it shows that document (or when nothing was passed), otherwise a
 * visible editor that does.
 */
export function invokingEditor(target: unknown): vscode.TextEditor | undefined {
	const active = vscode.window.activeTextEditor;
	if (!(target instanceof vscode.Uri)) {
		return active;
	}
	const same = (e: vscode.TextEditor) => e.document.uri.toString() === target.toString();
	return active && same(active) ? active : vscode.window.visibleTextEditors.find(same);
}

// Called when the extension is deactivated
export function deactivate() {}
