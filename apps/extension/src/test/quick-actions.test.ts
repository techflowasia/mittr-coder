import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ChatViewProvider, EXPLAIN_SELECTION_COMMAND, FIX_SELECTION_COMMAND } from '../chat-view';
import { invokingEditor } from '../extension';
import { createTiming } from './quick-action-timing';

const extension = () => vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')!;
// The right-click menu is opened from the editor, so it can require the editor's focus. The Command Palette cannot:
// opening it moves keyboard focus into its input, where `editorTextFocus` is false and would hide both commands.
const MENU_WHEN = 'editorTextFocus && editorHasSelection';
const PALETTE_WHEN = 'editorHasSelection';

type Answer = { ok: true } | { ok: false; reason: string };
type Recorded = {
	action: string;
	snapshot?: { relativePath?: string; selection?: { text: string; startLine: number; endLine: number } };
	problems?: Array<{ line: number; message: string }>;
};

/** Replaces `showWarningMessage` so the warnings are recorded instead of shown. */
function stubWarnings(): { warnings: string[]; restore: () => void } {
	const warnings: string[] = [];
	const win = vscode.window as unknown as { showWarningMessage: (m: string) => Thenable<unknown> };
	const original = win.showWarningMessage;
	win.showWarningMessage = (m: string) => {
		warnings.push(m);
		return Promise.resolve(undefined);
	};
	return { warnings, restore: () => (win.showWarningMessage = original) };
}

/**
 * Runs `quickAction` on a provider whose controller is a recording stand-in, so the test sees exactly what the
 * extension captured and asked for, without a page or a model. `timed` lets a suite measure the call.
 */
async function captureQuickAction(
	action: 'explain' | 'fix',
	editor: vscode.TextEditor | undefined,
	answer: Answer = { ok: true },
	timed: (run: () => Promise<void>) => Promise<void> = (run) => run(),
) {
	const requests: unknown[] = [];
	const focused: string[] = [];
	const fake = {
		ensureController: () => ({
			startQuickAction: async (request: unknown) => {
				requests.push(request);
				const r = request as { snapshot?: { relativePath?: string; selection?: unknown } };
				if (!r.snapshot?.selection) {
					return { ok: false, reason: 'Select some code first.' };
				}
				if (r.snapshot.relativePath === '.env') {
					return { ok: false, reason: '.env is excluded because it may contain secrets.' };
				}
				return { ok: true, outcome: Promise.resolve(answer) };
			},
		}),
		focus: async () => {
			focused.push('focus');
		},
	};
	await timed(() => ChatViewProvider.prototype.quickAction.call(fake as unknown as ChatViewProvider, action, editor));
	return { requests: requests as Recorded[], focused };
}

suite('Editor quick actions in the manifest', () => {
	test('two commands, one "Mittr Code" submenu in the editor right-click menu, and palette entries, all only with a selection', () => {
		const contributes = extension().packageJSON.contributes;
		const commands = contributes.commands.filter((c: { command: string }) => c.command === EXPLAIN_SELECTION_COMMAND || c.command === FIX_SELECTION_COMMAND);
		assert.deepStrictEqual(commands, [
			{ command: EXPLAIN_SELECTION_COMMAND, title: 'Explain Selection', category: 'Mittr Code' },
			{ command: FIX_SELECTION_COMMAND, title: 'Fix Selection', category: 'Mittr Code' },
		]);
		assert.deepStrictEqual(contributes.submenus, [{ id: 'mittr.editorActions', label: 'Mittr Code' }]);
		assert.deepStrictEqual(contributes.menus['editor/context'], [{ submenu: 'mittr.editorActions', when: MENU_WHEN, group: 'mittr@1' }]);
		assert.deepStrictEqual(contributes.menus['mittr.editorActions'], [
			{ command: EXPLAIN_SELECTION_COMMAND, group: 'mittr@1' },
			{ command: FIX_SELECTION_COMMAND, group: 'mittr@2' },
		]);
		assert.deepStrictEqual(contributes.menus.commandPalette, [
			{ command: EXPLAIN_SELECTION_COMMAND, when: PALETTE_WHEN },
			{ command: FIX_SELECTION_COMMAND, when: PALETTE_WHEN },
		]);
	});

	test('the Command Palette condition does not need the editor to have focus, because the palette takes it', () => {
		const palette = extension().packageJSON.contributes.menus.commandPalette as Array<{ when: string }>;
		assert.strictEqual(palette.length, 2);
		for (const entry of palette) {
			assert.ok(!entry.when.includes('editorTextFocus'), `a palette condition must not use editorTextFocus, got "${entry.when}"`);
			assert.ok(entry.when.includes('editorHasSelection'), `a palette condition must require a selection, got "${entry.when}"`);
		}
	});

	test('nothing else is added: no keybinding, no editor title button, and no other command gains a menu', () => {
		const contributes = extension().packageJSON.contributes;
		assert.strictEqual(contributes.keybindings, undefined);
		assert.strictEqual(contributes.menus['editor/title'], undefined);
		assert.deepStrictEqual(Object.keys(contributes.menus).sort(), ['commandPalette', 'editor/context', 'mittr.editorActions']);
		const inMenus = Object.values(contributes.menus as Record<string, Array<{ command?: string }>>).flat().flatMap((e) => (e.command ? [e.command] : []));
		assert.ok(inMenus.every((c) => c === EXPLAIN_SELECTION_COMMAND || c === FIX_SELECTION_COMMAND), `only the quick actions, got ${inMenus}`);
	});
});

/**
 * The refusal, warning and chat-state cases. They run against a stand-in editor that is never opened in VS Code,
 * so they need no editor tab, no activation and no real selection. The real editor path is in the suite below.
 */
suite('Editor quick action logic', () => {
	let warnings: string[];
	let restore: () => void;
	let dir: string;

	setup(() => {
		({ warnings, restore } = stubWarnings());
		dir = vscode.workspace.workspaceFolders![0].uri.fsPath;
	});
	teardown(() => restore());

	/** A stand-in with the parts of a text editor that the quick action reads: the document and the selection. */
	function standIn(file: string, text: string, selection: vscode.Selection): vscode.TextEditor {
		const lines = text.split('\n');
		const offset = (p: vscode.Position) => lines.slice(0, p.line).reduce((n, l) => n + l.length + 1, 0) + p.character;
		const document = {
			uri: vscode.Uri.file(path.join(dir, file)),
			isClosed: false,
			isUntitled: false,
			getText: (range?: vscode.Range) => (range ? text.slice(offset(range.start), offset(range.end)) : text),
		};
		return { document, selection } as unknown as vscode.TextEditor;
	}

	const none = new vscode.Selection(0, 0, 0, 0);

	test('on .env the editor says why, and the chat is not opened', async () => {
		const editor = standIn('.env', 'TOKEN=zebra\n', new vscode.Selection(0, 0, 0, 1));
		const { focused } = await captureQuickAction('explain', editor);
		assert.deepStrictEqual(warnings, ['.env is excluded because it may contain secrets.']);
		assert.deepStrictEqual(focused, []);
	});

	test('with no editor or no selection nothing harmful happens: a short warning, and the chat is not opened', async () => {
		const editor = standIn('src/app.ts', Array.from({ length: 30 }, (_, i) => `const v${i + 1} = ${i + 1};`).join('\n') + '\n', none);
		for (const target of [editor, undefined]) {
			warnings.length = 0;
			const { focused } = await captureQuickAction('fix', target);
			assert.deepStrictEqual(warnings, ['Select some code first.']);
			assert.deepStrictEqual(focused, []);
		}
	});

	test('when the page does not fill (the box has text), the editor says so after the chat opened', async () => {
		const editor = standIn('src/app.ts', Array.from({ length: 30 }, (_, i) => `const v${i + 1} = ${i + 1};`).join('\n') + '\n', new vscode.Selection(0, 0, 1, 0));
		const { focused } = await captureQuickAction('explain', editor, { ok: false, reason: 'The message box is not empty, or the chat is waiting for an answer.' });
		assert.deepStrictEqual(focused, ['focus']);
		assert.deepStrictEqual(warnings, ['The message box is not empty, or the chat is waiting for an answer.']);
	});
});

suite('Editor quick actions in the editor', function () {
	// Opening and closing an editor took up to 4.7 s on a 0.5 CPU host (docs/verification/quick-actions-227.md).
	this.timeout(15_000);
	const timing = createTiming(process.env.MITTR_QUICK_ACTION_TIMING === '1');
	const { measure } = timing;
	const cases: string[] = [];
	function timedTest(title: string, body: () => Promise<void>) {
		cases.push(title);
		test(title, () => measure('body', body));
	}
	suiteTeardown(timing.flush);
	// Written once, not before every case: rewriting a file empties it for a moment, and VS Code, which may still be
	// loading it from the case before, can then show an empty document whose selection has no text (issue #266).
	suiteSetup(() => {
		const src = path.join(vscode.workspace.workspaceFolders![0].uri.fsPath, 'src');
		fs.mkdirSync(src, { recursive: true });
		fs.writeFileSync(path.join(src, 'app.ts'), Array.from({ length: 30 }, (_, i) => `const v${i + 1} = ${i + 1};`).join('\n') + '\n');
	});
	let dir: string;
	let diagnostics: vscode.DiagnosticCollection;
	let warnings: string[];
	let restore: () => void;

	setup(function () {
		timing.next(cases.indexOf(this.currentTest!.title) + 1);
		return measure('setup', prepare);
	});

	async function prepare() {
		const ext = extension();
		await measure('activation', () => ext.activate(), ext.isActive);
		const finish = timing.start('fixtures');
		dir = vscode.workspace.workspaceFolders![0].uri.fsPath;
		diagnostics = vscode.languages.createDiagnosticCollection('mittr-quick-action-test');
		({ warnings, restore } = stubWarnings());
		finish();
	}

	teardown(() => {
		timing.flush();
		return measure('teardown', cleanup);
	});

	async function cleanup() {
		restore();
		diagnostics.dispose();
		await measure('close', () => vscode.commands.executeCommand('workbench.action.closeAllEditors'));
	}

	async function open(file: string, from: number, to: number): Promise<vscode.TextEditor> {
		const editor = await measure('open', () => vscode.window.showTextDocument(vscode.Uri.file(path.join(dir, file))));
		editor.selection = new vscode.Selection(from - 1, 0, to, 0);
		return editor;
	}

	const timedDirect = (run: () => Promise<void>) => measure('direct', run);

	/** Diagnostics only (issue #262): one line with the window focus, the active editor and its selection. */
	function editorState(editor: vscode.TextEditor): string {
		const active = vscode.window.activeTextEditor;
		const sel = active?.selection;
		return [
			`windowFocused=${vscode.window.state.focused}`,
			`opened=${editor.document.uri.fsPath}`,
			`active=${active?.document.uri.fsPath ?? 'none'}`,
			`activeIsOpened=${active === editor}`,
			`selection=${sel ? `${sel.start.line}:${sel.start.character}-${sel.end.line}:${sel.end.character} empty=${sel.isEmpty}` : 'none'}`,
			`selectedText=${JSON.stringify(active?.document.getText(sel))}`,
			`visibleEditors=${vscode.window.visibleTextEditors.length}`,
		].join(' ');
	}

	timedTest('Explain captures the selected lines of the editor it ran in, opens the chat, and sends no problems', async () => {
		const editor = await open('src/app.ts', 10, 11);
		diagnostics.set(editor.document.uri, [new vscode.Diagnostic(new vscode.Range(9, 0, 9, 5), 'bad', vscode.DiagnosticSeverity.Error)]);
		const { requests, focused } = await captureQuickAction('explain', editor, { ok: true }, timedDirect);
		assert.strictEqual(requests.length, 1);
		assert.strictEqual(requests[0].action, 'explain');
		assert.deepStrictEqual(requests[0].snapshot?.selection, { text: 'const v10 = 10;\nconst v11 = 11;\n', startLine: 10, endLine: 11 });
		assert.strictEqual(requests[0].snapshot?.relativePath, 'src/app.ts');
		assert.strictEqual(requests[0].problems, undefined);
		assert.deepStrictEqual(focused, ['focus']);
		assert.deepStrictEqual(warnings, []);
	});

	timedTest('Fix also reads what the editor reports for that file', async () => {
		const editor = await open('src/app.ts', 10, 11);
		diagnostics.set(editor.document.uri, [new vscode.Diagnostic(new vscode.Range(9, 0, 9, 5), 'bad', vscode.DiagnosticSeverity.Error)]);
		const { requests } = await captureQuickAction('fix', editor, { ok: true }, timedDirect);
		assert.ok(requests[0].problems?.some((p) => p.line === 10 && p.message === 'bad'));
	});

	timedTest('the editor it ran in: the menu\'s document, else the active editor', async () => {
		const app = await open('src/app.ts', 1, 2);
		assert.strictEqual(invokingEditor(undefined), vscode.window.activeTextEditor);
		assert.strictEqual(invokingEditor(app.document.uri)?.document.uri.toString(), app.document.uri.toString());
		assert.strictEqual(invokingEditor(vscode.Uri.file(path.join(dir, 'not-open.ts'))), undefined);
		assert.strictEqual(invokingEditor('not a uri'), vscode.window.activeTextEditor);
	});

	timedTest('both commands are registered, and the real command on a selection is not refused', async () => {
		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes(EXPLAIN_SELECTION_COMMAND) && commands.includes(FIX_SELECTION_COMMAND));
		const editor = await open('src/app.ts', 3, 4);
		// Diagnostics only (issue #262): record the editor state the command will see, so a failure shows why it refused.
		const state = editorState(editor);
		console.log(`[quick-actions] before dispatch: ${state}`);
		// The real command runs against the real chat. Whether the page fills is covered by the webview and controller tests.
		await measure('dispatch', () => vscode.commands.executeCommand(EXPLAIN_SELECTION_COMMAND));
		assert.ok(!warnings.some((w) => /excluded|Select some code/.test(w)), `no refusal, got ${warnings}; state before dispatch: ${state}`);
	});
});
