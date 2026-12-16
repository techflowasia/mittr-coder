import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { EditorBuffers } from '../vscode-adapters';

/**
 * Runs one undo in the editor showing `document`. `undo` acts on whatever widget has focus, and VS Code's own
 * chat view may take the focus while the test runs (it then undoes in the chat input and leaves the document
 * alone). The editor only takes the command while the window itself has operating-system focus, which a test
 * window started in the background does not have (`window.state.focused` stays false and `undo` changes nothing),
 * so the window is focused first. Focus is re-established on each attempt, and a run that left the text unchanged
 * is repeated. A run that changed the text is never repeated, so a second undo step would still be caught by the
 * caller's assertion.
 */
async function undoInEditor(document: vscode.TextDocument): Promise<void> {
	for (let attempt = 0; attempt < 10; attempt++) {
		await vscode.commands.executeCommand('workbench.action.focusWindow');
		await vscode.window.showTextDocument(document, { preserveFocus: false });
		await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
		if (vscode.window.activeTextEditor?.document === document) {
			const before = document.getText();
			await vscode.commands.executeCommand('undo');
			if (document.getText() !== before) {
				return;
			}
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
	// Without operating-system focus the editor ignores `undo`, so a mismatch would say nothing about the code
	// under test. Say what is wrong instead (a locked screen or a sleeping display gives the window no focus).
	assert.ok(
		vscode.window.state.focused,
		'The VS Code test window never got operating-system focus (is the screen locked or the display asleep?), so `undo` was not applied to the editor.',
	);
}

suite('EditorBuffers (open documents)', function () {
	this.timeout(15_000);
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
