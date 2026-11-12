import * as assert from 'assert';
import * as vscode from 'vscode';
import { HELLO_WORLD_COMMAND, HELLO_WORLD_MESSAGE } from '../extension';

suite('Extension Test Suite', () => {
	function findExtension() {
		return vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder');
	}

	test('extension is present', () => {
		assert.ok(findExtension(), 'extension mittr-coder not found');
	});

	test('extension activates', async () => {
		const ext = findExtension();
		assert.ok(ext);
		await ext.activate();
		assert.strictEqual(ext.isActive, true);
	});

	test('helloWorld command is registered', async () => {
		await findExtension()?.activate();
		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes(HELLO_WORLD_COMMAND));
	});

	test('helloWorld command shows information message', async () => {
		await findExtension()?.activate();

		const original = vscode.window.showInformationMessage;
		const messages: string[] = [];
		(vscode.window as any).showInformationMessage = (msg: string) => {
			messages.push(msg);
			return Promise.resolve(undefined);
		};

		try {
			await vscode.commands.executeCommand(HELLO_WORLD_COMMAND);
		} finally {
			(vscode.window as any).showInformationMessage = original;
		}

		assert.deepStrictEqual(messages, [HELLO_WORLD_MESSAGE]);
	});
});
