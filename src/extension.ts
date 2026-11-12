import * as vscode from 'vscode';

export const HELLO_WORLD_COMMAND = 'mittr-coder.helloWorld';
export const HELLO_WORLD_MESSAGE = 'Hello World from Mittr Coder!';

// Called when the extension is activated (first time the command is executed)
export function activate(context: vscode.ExtensionContext) {
	console.log('Extension "mittr-coder" is now active!');

	const helloWorld = vscode.commands.registerCommand(HELLO_WORLD_COMMAND, () => {
		vscode.window.showInformationMessage(HELLO_WORLD_MESSAGE);
	});

	context.subscriptions.push(helloWorld);
}

// Called when the extension is deactivated
export function deactivate() {}
