import * as vscode from 'vscode';

export const HELLO_WORLD_COMMAND = 'mittr-coder.hello';

// Called when the extension is activated (first time the command is executed)
export function activate(context: vscode.ExtensionContext) {
	console.log('Extension "mittr-coder" is now active!');

	const command = vscode.commands.registerCommand(HELLO_WORLD_COMMAND, async () => {
		const name = await vscode.window.showInputBox({
			prompt: 'What is your name?',
			placeHolder: 'Developer'
		});

		if (!name) {return;}

		vscode.window.showInformationMessage(`Hello ${name} from Mittr Coder!`);
	});

	context.subscriptions.push(command);
}

// Called when the extension is deactivated
export function deactivate() {}
