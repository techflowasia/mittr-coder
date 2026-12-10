import * as assert from 'assert';
import * as vscode from 'vscode';
import { CLEAR_API_KEY_COMMAND, HELLO_WORLD_COMMAND, OPEN_CHAT_COMMAND, SET_API_KEY_COMMAND, type ExtensionApi } from '../extension';
import { ChatViewProvider } from '../chat-view';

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

	test('activation alone reveals the chat: nothing has run Open Chat yet', async () => {
		const state = await chat();
		await until('the activation reveal to resolve the view and the page to announce ready', () => state.resolved() && state.ready());
		assert.strictEqual(state.controllersCreated(), 1, 'the reveal must reuse the one chat');
	});

	test('Open Chat shows the view, and running it again creates no second chat', async () => {
		const state = await chat();
		await vscode.commands.executeCommand(OPEN_CHAT_COMMAND);
		await until('the view to be resolved', () => state.resolved());
		await until('the visible page to announce ready', () => state.ready() && state.visible());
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

	// `focus` is run on a stand-in provider so that only what it touches is observed.
	const withExecuteCommand = async (replacement: (...args: unknown[]) => Promise<unknown>, run: () => Promise<void>) => {
		const commands = vscode.commands as unknown as { executeCommand: (...args: unknown[]) => Promise<unknown> };
		const original = commands.executeCommand;
		commands.executeCommand = replacement;
		try {
			await run();
		} finally {
			commands.executeCommand = original;
		}
	};

	test('focus delegates location to the editor without moving, resetting or re-showing a view', async () => {
		const calls: unknown[][] = [];
		await withExecuteCommand(async (...args) => { calls.push(args); }, async () => {
			await ChatViewProvider.prototype.focus.call({ view: { show: () => assert.fail('the editor owns reveal and location') } } as unknown as ChatViewProvider);
		});
		assert.deepStrictEqual(calls, [['mittrCoder.chat.focus']]);
	});

	test('focus signals only a ready page, and only after the editor reveal completed', async () => {
		const events: unknown[] = [];
		await withExecuteCommand(async (...args) => { events.push(args); }, async () => {
			for (const pageReady of [false, true]) {
				events.length = 0;
				await ChatViewProvider.prototype.focus.call({ pageReady, port: { post: (message: unknown) => events.push(message) } } as unknown as ChatViewProvider);
				assert.deepStrictEqual(events, pageReady ? [['mittrCoder.chat.focus'], { type: 'focus_chat' }] : [['mittrCoder.chat.focus']]);
			}
		});
	});

	test('a failed reveal does not signal the hidden page', async () => {
		const events: unknown[] = [];
		await withExecuteCommand(async () => { throw new Error('cannot reveal'); }, async () => {
			await assert.rejects(ChatViewProvider.prototype.focus.call({ pageReady: true, port: { post: (message: unknown) => events.push(message) } } as unknown as ChatViewProvider), /cannot reveal/);
		});
		assert.deepStrictEqual(events, []);
	});

	test('revealing the chat reaches no controller: no sign-in, model request, tool or answer starts', async () => {
		const touched: string[] = [];
		const posted: unknown[] = [];
		// Any member other than the page-ready flag and the port is a way to start work; touching one fails the test.
		const provider = new Proxy({ pageReady: true, port: { post: (message: unknown) => posted.push(message) } }, {
			get(target, key) {
				if (key in target) {
					return (target as Record<PropertyKey, unknown>)[key];
				}
				touched.push(String(key));
				return undefined;
			},
		});
		const commandsRun: string[] = [];
		await withExecuteCommand(async (...args) => { commandsRun.push(String(args[0])); }, async () => {
			await ChatViewProvider.prototype.focus.call(provider as unknown as ChatViewProvider);
		});
		assert.deepStrictEqual(touched, []);
		assert.deepStrictEqual(commandsRun, ['mittrCoder.chat.focus'], 'only the editor reveal command runs');
		assert.deepStrictEqual(posted, [{ type: 'focus_chat' }], 'the page only gets the UI-only focus cue');
	});
});
