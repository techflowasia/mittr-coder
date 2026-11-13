import * as assert from 'assert';
import * as vscode from 'vscode';
import { CLEAR_API_KEY_COMMAND, HELLO_WORLD_COMMAND, OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND } from '../extension';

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

suite('Mittr Code tab', () => {
	function chatTabs() {
		return vscode.window.tabGroups.all.flatMap((g) => g.tabs).filter((t) => t.label === 'Mittr Code');
	}

	test('chat and key commands are registered', async () => {
		await vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')?.activate();
		const commands = await vscode.commands.getCommands(true);
		for (const id of [OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND, CLEAR_API_KEY_COMMAND]) {
			assert.ok(commands.includes(id), id);
		}
	});

	test('settings have their defaults', () => {
		const config = vscode.workspace.getConfiguration('mittrCoder');
		assert.strictEqual(config.get('provider'), 'anthropic');
		assert.strictEqual(config.get('model'), 'claude-sonnet-5-5');
		assert.strictEqual(config.get('anthropic.baseUrl'), '');
		assert.strictEqual(config.get('openaiCompatible.baseUrl'), '');
	});

	async function waitForTabs(count: number): Promise<number> {
		for (let i = 0; i < 40 && chatTabs().length !== count; i++) {
			await new Promise((r) => setTimeout(r, 50));
		}
		return chatTabs().length;
	}

	test('opening twice reveals the same tab instead of creating another', async () => {
		await vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')?.activate();
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		assert.strictEqual(await waitForTabs(1), 1);
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await new Promise((r) => setTimeout(r, 200));
		assert.strictEqual(chatTabs().length, 1, 'a second open must not create a second tab');
		await vscode.commands.executeCommand('workbench.action.closeAllEditors');
		assert.strictEqual(await waitForTabs(0), 0);
	});
});
