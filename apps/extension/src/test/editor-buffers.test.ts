import * as assert from 'assert';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { EditorBuffers } from '../vscode-adapters';

/** Diagnostics only (issue #259): the name of the app in front on macOS. Never throws, so it cannot change a test's result. */
async function frontmostApp(): Promise<string> {
	if (process.platform !== 'darwin') {
		return 'not macOS';
	}
	const run = (args: string[]) =>
		new Promise<string>((resolve, reject) => {
			execFile('/usr/bin/lsappinfo', args, { timeout: 2_000 }, (error, stdout) => (error ? reject(error) : resolve(stdout.trim())));
		});
	try {
		const front = await run(['front']);
		const info = await run(['info', '-only', 'name', front]);
		return /"([^"]+)"/.exec(info)?.[1] ?? `unknown (${front || 'none'})`;
	} catch (error) {
		return `unavailable (${error instanceof Error ? error.message : String(error)})`;
	}
}

/**
 * Diagnostics only (issue #259): the frontmost app, looked up once per suite and printed when the suite starts and
 * when it ends, so passing rounds also show what held focus. The lookups run in the background and are not awaited,
 * so they add no delay to the test.
 */
function logFrontmostAppAtSuiteEnd(): void {
	let printed = false;
	const print = (app: string) => {
		if (!printed) {
			printed = true;
			console.log(`[frontmostApp] at suite end: ${app}`);
		}
	};
	void frontmostApp().then(
		(app) => {
			console.log(`[frontmostApp] at suite start: ${app}`);
			print(app);
		},
		(error) => {
			const why = `unavailable (${error instanceof Error ? error.message : String(error)})`;
			console.log(`[frontmostApp] at suite start: ${why}`);
			print(why);
		},
	);
	suiteTeardown(() => {
		if (!printed) {
			print('not captured');
		}
	});
}

/**
 * Gives the test window operating-system focus and waits until VS Code reports it. `focusWindow` returns before
 * the operating system has moved the focus (measured 40-190 ms later on macOS), and until then the editor ignores
 * `undo`. Resolves false if the focus never arrives, for example on a locked screen or a sleeping display.
 */
let frontmostAppLogged = false;

async function focusTestWindow(): Promise<boolean> {
	// Diagnostics only (issue #259): the state the window was in when focus was requested, and after it.
	const state = (label: string) =>
		`${label}: windowFocused=${vscode.window.state.focused} activeEditor=${vscode.window.activeTextEditor?.document.uri.fsPath ?? 'none'} visibleEditors=${vscode.window.visibleTextEditors.length}`;
	const log: string[] = [state('before')];
	if (vscode.window.state.focused) {
		return true;
	}
	const focused = new Promise<boolean>((resolve) => {
		const timer = setTimeout(() => {
			subscription.dispose();
			resolve(false);
		}, 5_000);
		const subscription = vscode.window.onDidChangeWindowState((next) => {
			if (next.focused) {
				clearTimeout(timer);
				subscription.dispose();
				resolve(true);
			}
		});
	});
	await vscode.commands.executeCommand('workbench.action.focusWindow');
	log.push(state('afterFocusWindow'));
	const result = vscode.window.state.focused || (await focused);
	log.push(state(result ? 'focusedInTime' : 'timedOut'));
	if (!result) {
		console.log(`[focusTestWindow] no operating-system focus: frontmostApp=${await frontmostApp()} | ${log.join(' | ')}`);
	} else if (!frontmostAppLogged) {
		frontmostAppLogged = true;
		void frontmostApp().then((app) => console.log(`[focusTestWindow] first focused call: frontmostApp=${app} | ${log.join(' | ')}`));
	}
	return result;
}

/**
 * Runs one undo in the editor showing `document`. `undo` acts on whatever widget has focus, and only while the
 * window itself has operating-system focus, which a test window started in the background does not have at
 * first. So the window is focused and the focus awaited before anything else; without it the test fails with
 * that reason rather than a misleading text mismatch. VS Code's own chat view may also take the focus (it then
 * undoes in the chat input and leaves the document alone), so the editor is focused on each attempt and a run
 * that left the text unchanged is repeated. A run that changed the text is never repeated, so a second undo step
 * would still be caught by the caller's assertion.
 */
async function undoInEditor(document: vscode.TextDocument): Promise<void> {
	const focused = await focusTestWindow();
	// Diagnostics only (issue #259): record the state of each attempt so a failure shows why undo did nothing.
	const log: string[] = [`focusTestWindow=${focused} windowFocused=${vscode.window.state.focused}`];
	assert.ok(
		focused,
		'The VS Code test window never got operating-system focus (is the screen locked or the display asleep?), so `undo` cannot reach the editor.',
	);
	for (let attempt = 0; attempt < 10; attempt++) {
		await vscode.window.showTextDocument(document, { preserveFocus: false });
		await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
		const editor = vscode.window.activeTextEditor;
		const active = editor?.document;
		const onDocument = active === document;
		const before = document.getText();
		const versionBefore = document.version;
		if (onDocument) {
			await vscode.commands.executeCommand('undo');
		}
		const after = document.getText();
		// Diagnostics only (issue #259). `version` rises on every edit and falls on undo, so an unchanged version after undo
		// means the undo step was not on this document; `activeIsEditor` says whether the document's editor is the active one.
		log.push(
			`attempt=${attempt} windowFocused=${vscode.window.state.focused} activeIsDocument=${onDocument} editorIsActive=${editor?.viewColumn !== undefined} activeUri=${active?.uri.toString() ?? 'none'} changed=${after !== before} version=${versionBefore}->${document.version} dirty=${document.isDirty}`,
		);
		if (onDocument && after !== before) {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	console.log(`[undoInEditor] gave up after 10 attempts: ${log.join(' | ')}`);
}

suite('EditorBuffers (open documents)', function () {
	this.timeout(15_000);
	logFrontmostAppAtSuiteEnd();
	let dir: string;
	setup(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-buffers-'));
	});
	teardown(async () => {
		await vscode.commands.executeCommand('workbench.action.closeAllEditors');
		// VS Code may persist local editor history after the test. Keep these files
		// until the test process exits so that asynchronous history copies cannot race cleanup.
	});

	test('returns the text of a document that is open, including edits that are not saved', async () => {
		const file = path.join(dir, 'sub', 'a.ts');
		fs.mkdirSync(path.dirname(file));
		fs.writeFileSync(file, 'saved text');
		const buffers = new EditorBuffers(dir);
		assert.strictEqual(buffers.get('sub/a.ts'), undefined, 'a file that is not open is not served from an editor');

		const document = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
		assert.strictEqual(buffers.get('sub/a.ts'), 'saved text');
		const edit = new vscode.WorkspaceEdit();
		edit.insert(document.uri, new vscode.Position(0, 0), 'UNSAVED ');
		await vscode.workspace.applyEdit(edit);
		assert.ok(document.isDirty);
		assert.strictEqual(buffers.get('sub/a.ts'), 'UNSAVED saved text');
		assert.strictEqual(fs.readFileSync(file, 'utf8'), 'saved text', 'the disk still has the saved text');
	});

	suite('replace', () => {
		const open = async (name: string, text: string) => {
			const file = path.join(dir, name);
			fs.writeFileSync(file, text);
			return vscode.workspace.openTextDocument(vscode.Uri.file(file));
		};

		test('changes an open, saved document through the editor and saves it', async () => {
			const document = await open('a.ts', 'one\ntwo\nthree');
			const buffers = new EditorBuffers(dir);
			assert.strictEqual(await buffers.replace('a.ts', 'one\ntwo\nthree', 'one\nTWO\nthree'), 'done');
			assert.strictEqual(document.getText(), 'one\nTWO\nthree');
			assert.strictEqual(document.isDirty, false);
			assert.strictEqual(fs.readFileSync(path.join(dir, 'a.ts'), 'utf8'), 'one\nTWO\nthree');
		});

		test('keeps unsaved text unsaved, and the edit is one undo step', async () => {
			const document = await open('b.ts', 'saved');
			const typed = new vscode.WorkspaceEdit();
			typed.insert(document.uri, new vscode.Position(0, 0), 'UNSAVED ');
			await vscode.workspace.applyEdit(typed);
			const buffers = new EditorBuffers(dir);
			assert.strictEqual(await buffers.replace('b.ts', 'UNSAVED saved', 'UNSAVED changed'), 'done');
			assert.strictEqual(document.getText(), 'UNSAVED changed');
			assert.ok(document.isDirty, 'still unsaved');
			assert.strictEqual(fs.readFileSync(path.join(dir, 'b.ts'), 'utf8'), 'saved', 'the disk was not touched');
			await undoInEditor(document);
			assert.strictEqual(document.getText(), 'UNSAVED saved', 'one undo restores the text before the change');
		});

		test('refuses when the document text is not what was expected', async () => {
			const document = await open('c.ts', 'now');
			const buffers = new EditorBuffers(dir);
			assert.strictEqual(await buffers.replace('c.ts', 'then', 'x'), 'changed');
			assert.strictEqual(document.getText(), 'now');
		});

		test('says not_open for a file no editor holds', async () => {
			fs.writeFileSync(path.join(dir, 'd.ts'), 'x');
			assert.strictEqual(await new EditorBuffers(dir).replace('d.ts', 'x', 'y'), 'not_open');
			assert.strictEqual(fs.readFileSync(path.join(dir, 'd.ts'), 'utf8'), 'x');
		});

		test('changes only the part that differs and handles text that grows, shrinks, or empties', async () => {
			const document = await open('e.ts', 'a b c');
			const buffers = new EditorBuffers(dir);
			assert.strictEqual(await buffers.replace('e.ts', 'a b c', 'a bbbb c'), 'done');
			assert.strictEqual(document.getText(), 'a bbbb c');
			assert.strictEqual(await buffers.replace('e.ts', 'a bbbb c', 'a c'), 'done');
			assert.strictEqual(document.getText(), 'a c');
			assert.strictEqual(await buffers.replace('e.ts', 'a c', ''), 'done');
			assert.strictEqual(document.getText(), '');
		});
	});

	test('knows nothing without a workspace root and ignores paths that are not open', () => {
		assert.strictEqual(new EditorBuffers(undefined).get('a.ts'), undefined);
		assert.strictEqual(new EditorBuffers(dir).get('missing.ts'), undefined);
	});
});
