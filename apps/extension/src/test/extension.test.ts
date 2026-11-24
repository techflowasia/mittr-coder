import * as assert from 'assert';
import * as vscode from 'vscode';
import { CLEAR_API_KEY_COMMAND, HELLO_WORLD_COMMAND, OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND, type ExtensionApi } from '../extension';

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

suite('Mittr Code chat view', () => {
	const extension = () => vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')!;
	const chat = async () => ((await extension().activate()) as ExtensionApi).chatView;
	const until = async (what: string, ok: () => boolean) => {
		for (let i = 0; i < 100 && !ok(); i++) {
			await new Promise((r) => setTimeout(r, 50));
		}
		assert.ok(ok(), `timed out waiting for ${what}`);
	};

	test('chat and key commands are registered', async () => {
		await extension().activate();
		const commands = await vscode.commands.getCommands(true);
		for (const id of [OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND, CLEAR_API_KEY_COMMAND]) {
			assert.ok(commands.includes(id), id);
		}
	});

	test('settings have their defaults', () => {
		const config = vscode.workspace.getConfiguration('mittrCoder');
		assert.strictEqual(config.inspect('provider')?.defaultValue, 'mittr');
		assert.strictEqual(config.get('provider'), 'mittr');
		assert.strictEqual(config.get('model'), 'claude-sonnet-5-5');
		assert.strictEqual(config.get('anthropic.baseUrl'), '');
		assert.strictEqual(config.get('openaiCompatible.baseUrl'), '');
	});

	test('Open Chat shows the view, and running it again creates no second chat', async () => {
		const state = await chat();
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await until('the view to be resolved', () => state.resolved());
		assert.strictEqual(state.controllersCreated(), 1);
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await new Promise((r) => setTimeout(r, 200));
		assert.strictEqual(state.controllersCreated(), 1, 'a second open must not create a second chat');
	});

	test('hiding the sidebar and showing the chat again keeps the same chat', async () => {
		const state = await chat();
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await until('the view to be resolved', () => state.resolved());
		await vscode.commands.executeCommand('workbench.action.closeSidebar');
		await new Promise((r) => setTimeout(r, 200));
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await new Promise((r) => setTimeout(r, 300));
		assert.strictEqual(state.controllersCreated(), 1, 'hiding and showing must not start a new chat');
	});

	test('no editor tab is opened for the chat any more', async () => {
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await new Promise((r) => setTimeout(r, 200));
		const tabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs).filter((t) => t.label === 'Mittr Code');
		assert.deepStrictEqual(tabs, []);
	});
});
