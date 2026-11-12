import * as assert from 'assert';
import * as vscode from 'vscode';
import { HELLO_WORLD_COMMAND } from '../extension';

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

	test('hello command is registered', async () => {
		await findExtension()?.activate();
		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes(HELLO_WORLD_COMMAND));
	});

	async function runHello(inputValue: string | undefined) {
		await findExtension()?.activate();

		const win = vscode.window as any;
		const originalInput = win.showInputBox;
		const originalInfo = win.showInformationMessage;
		const messages: string[] = [];

		win.showInputBox = () => Promise.resolve(inputValue);
		win.showInformationMessage = (msg: string) => {
			messages.push(msg);
			return Promise.resolve(undefined);
		};

		try {
			await vscode.commands.executeCommand(HELLO_WORLD_COMMAND);
		} finally {
			win.showInputBox = originalInput;
			win.showInformationMessage = originalInfo;
		}

		return messages;
	}

	test('hello command greets the entered name', async () => {
		assert.deepStrictEqual(await runHello('Prawee'), ['Hello Prawee from Mittr Coder!']);
	});

	test('hello command shows nothing when input is cancelled', async () => {
		assert.deepStrictEqual(await runHello(undefined), []);
	});

	test('hello command shows nothing when input is empty', async () => {
		assert.deepStrictEqual(await runHello(''), []);
	});
});
