import * as vscode from 'vscode';
import {
	CLEAR_API_KEY_COMMAND,
	ChatPanel,
	OPEN_CHAT_COMMAND,
	SET_API_KEY_COMMAND,
} from './chat-panel';
import { KeyStore, runClearKeyFlow, runSetKeyFlow } from '@mittr/host';
import { keyPrompt, secretsAdapter } from './vscode-adapters';

export const HELLO_WORLD_COMMAND = 'mittr-coder.hello';
export { CLEAR_API_KEY_COMMAND, OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND };

// Called when the extension is activated (first time a command is executed)
export function activate(context: vscode.ExtensionContext) {
	console.log('Extension "mittr-coder" is now active!');

	const keys = new KeyStore(secretsAdapter(context.secrets));

	context.subscriptions.push(
		vscode.commands.registerCommand(HELLO_WORLD_COMMAND, async () => {
			const name = await vscode.window.showInputBox({
				prompt: 'What is your name?',
				placeHolder: 'Developer'
			});

			if (!name) {return;}

			vscode.window.showInformationMessage(`Hello ${name} from Mittr Coder!`);
		}),
		vscode.commands.registerCommand(OPEN_CHAT_COMMAND, () => ChatPanel.open(context, keys)),
		vscode.commands.registerCommand(SET_API_KEY_COMMAND, async () => {
			await runSetKeyFlow(keys, keyPrompt);
			ChatPanel.refresh();
		}),
		vscode.commands.registerCommand(CLEAR_API_KEY_COMMAND, async () => {
			await runClearKeyFlow(keys, keyPrompt);
			ChatPanel.refresh();
		})
	);
}

// Called when the extension is deactivated
export function deactivate() {}
