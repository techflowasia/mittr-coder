import * as vscode from 'vscode';
import {
	CLEAR_API_KEY_COMMAND,
	ChatViewProvider,
	OPEN_CHAT_COMMAND,
	SET_API_KEY_COMMAND,
	VIEW_ID,
	type ChatViewState,
} from './chat-view';
import { KeyStore, runClearKeyFlow, runSetKeyFlow } from '@mittr/host';
import { keyPrompt, secretsAdapter } from './vscode-adapters';

export const HELLO_WORLD_COMMAND = 'mittr-coder.hello';
export { CLEAR_API_KEY_COMMAND, OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND };

// Called when the extension is activated (first time a command is executed)
export interface ExtensionApi {
	/** Read-only facts about the chat view, for tests. */
	chatView: ChatViewState;
}

export function activate(context: vscode.ExtensionContext): ExtensionApi {
	console.log('Extension "mittr-coder" is now active!');

	const keys = new KeyStore(secretsAdapter(context.secrets));
	const chat = new ChatViewProvider(context, keys);

	context.subscriptions.push(
		chat,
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
		vscode.commands.registerCommand(SET_API_KEY_COMMAND, async () => {
			await runSetKeyFlow(keys, keyPrompt);
			chat.refresh();
		}),
		vscode.commands.registerCommand(CLEAR_API_KEY_COMMAND, async () => {
			await runClearKeyFlow(keys, keyPrompt);
			chat.refresh();
		})
	);
	return { chatView: chat.state() };
}

// Called when the extension is deactivated
export function deactivate() {}
