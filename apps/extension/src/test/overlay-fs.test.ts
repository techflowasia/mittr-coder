import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import {
	FileSystemError,
	ToolRegistry,
	createReadTools,
	prepareCall,
	runChatTurn,
	type FileContent,
	type FileSystemPort,
} from '@mittr/core';
import { CollectingEventSink, FakeApproval, FakeFileSystem, FakeProvider } from '@mittr/core/testing';
import { NodeFileSystem } from '../node-fs';
import { OverlayFileSystem } from '../overlay-fs';
import type { BufferPort } from '../ports';
import { EditorBuffers } from '../vscode-adapters';

class FakeBuffers implements BufferPort {
	readonly asked: string[] = [];
	readonly replaced: Array<{ path: string; expect: string; text: string }> = [];
	constructor(private readonly open: Record<string, string>) {}
	get(relativePath: string): string | undefined {
		this.asked.push(relativePath);
		return this.open[relativePath];
	}
	async replace(relativePath: string, expect: string, text: string): Promise<'done' | 'changed' | 'not_open'> {
		this.replaced.push({ path: relativePath, expect, text });
		if (this.open[relativePath] === undefined) {
			return 'not_open';
		}
		if (this.open[relativePath] !== expect) {
			return 'changed';
		}
		this.open[relativePath] = text;
		return 'done';
	}
}

const read = (port: FileSystemPort, p: string, maxBytes = 1000): Promise<FileContent> => port.read(p, { maxBytes });
const use = (port: FileSystemPort, name: string, input: unknown) =>
	prepareCall(new ToolRegistry(createReadTools(port)), { id: 'c', name, input }).run({ signal: new AbortController().signal });

suite('OverlayFileSystem', () => {
	test('unsaved editor text wins over the text on disk, and other files come from disk', async () => {
		const disk = new FakeFileSystem({ files: { 'src/app.ts': 'on disk', 'other.ts': 'other on disk' } });
		const overlay = new OverlayFileSystem(disk, new FakeBuffers({ 'src/app.ts': 'edited, not saved' }));
		assert.strictEqual((await read(overlay, 'src/app.ts')).text, 'edited, not saved');
		assert.strictEqual((await read(overlay, 'other.ts')).text, 'other on disk');
	});

	test('through read_file the assistant sees the unsaved text', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'old' } });
		const out = await use(new OverlayFileSystem(disk, new FakeBuffers({ 'a.ts': 'new, unsaved' })), 'read_file', { path: 'a.ts' });
		assert.strictEqual(out.text, 'a.ts: lines 1-1 of 1\nnew, unsaved');
	});

	test('an editor text that looks binary or is over the byte limit is flagged like a file would be', async () => {
		const disk = new FakeFileSystem({ files: { 'a.txt': 'x', 'b.txt': 'x' } });
		const overlay = new OverlayFileSystem(disk, new FakeBuffers({ 'a.txt': 'ab\0cd', 'b.txt': 'y'.repeat(50) }));
		assert.strictEqual((await read(overlay, 'a.txt')).binary, true);
		assert.deepStrictEqual(await read(overlay, 'b.txt', 10), { text: 'y'.repeat(10), binary: false, truncated: true });
	});

	test('the real file system is asked first, so a missing file or a folder is reported even when an editor has the path', async () => {
		const disk = new FakeFileSystem({ files: { 'dir/x.txt': 'x' } });
		const overlay = new OverlayFileSystem(disk, new FakeBuffers({ 'gone.txt': 'ghost', dir: 'ghost' }));
		await assert.rejects(read(overlay, 'gone.txt'), (e: FileSystemError) => e.code === 'not_found');
		await assert.rejects(read(overlay, 'dir'), (e: FileSystemError) => e.code === 'is_a_directory');
	});

	test('an open .env is refused before any editor is asked, saved or not', async () => {
		const disk = new FakeFileSystem({ files: { '.env': 'KEY=1' } });
		const buffers = new FakeBuffers({ '.env': 'KEY=unsaved-secret' });
		const out = await use(new OverlayFileSystem(disk, buffers), 'read_file', { path: '.env' });
		assert.deepStrictEqual([out.ok, out.code], [false, 'refused']);
		assert.ok(!out.text.includes('unsaved-secret') && !out.text.includes('KEY=1'));
		assert.deepStrictEqual(buffers.asked, []);
		assert.deepStrictEqual(disk.calls, []);
	});

	test('list and search go straight to the real file system', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'needle' } });
		const overlay = new OverlayFileSystem(disk, new FakeBuffers({ 'a.ts': 'unsaved only text' }));
		assert.deepStrictEqual((await overlay.list('')).map((e) => e.name), ['a.ts']);
		const found = await overlay.search({ query: 'needle', limit: 5, exclude: () => false });
		assert.deepStrictEqual(found.hits.map((h) => h.path), ['a.ts'], 'searching reads the disk');
	});

	test('a change to a file an editor holds goes through the editor, not to the disk', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'saved' } });
		const buffers = new FakeBuffers({ 'a.ts': 'unsaved text' });
		const overlay = new OverlayFileSystem(disk, buffers);
		await overlay.write('a.ts', 'unsaved text, edited', 'unsaved text');
		assert.deepStrictEqual(buffers.replaced, [{ path: 'a.ts', expect: 'unsaved text', text: 'unsaved text, edited' }]);
		assert.strictEqual(disk.text('a.ts'), 'saved', 'the disk is not written behind the editor');
		assert.deepStrictEqual(disk.calls.filter((c) => c.method === 'write'), []);
	});

	test('a change is refused when the editor text is not what the user was shown', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'saved' } });
		const overlay = new OverlayFileSystem(disk, new FakeBuffers({ 'a.ts': 'the user typed more' }));
		await assert.rejects(overlay.write('a.ts', 'x', 'saved'), (e: FileSystemError) => e.code === 'changed');
		assert.strictEqual(disk.text('a.ts'), 'saved');
	});

	test('a file no editor holds is written to the disk, and so is every new file', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'one' } });
		const buffers = new FakeBuffers({});
		const overlay = new OverlayFileSystem(disk, buffers);
		await overlay.write('a.ts', 'two', 'one');
		await overlay.write('new.ts', 'new', null);
		assert.deepStrictEqual([disk.text('a.ts'), disk.text('new.ts')], ['two', 'new']);
		assert.deepStrictEqual(buffers.replaced, []);
	});

	test('an editor closed in the middle falls back to the disk, which must still match', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'on disk' } });
		const buffers = new FakeBuffers({ 'a.ts': 'in editor' });
		buffers.replace = async () => 'not_open';
		const overlay = new OverlayFileSystem(disk, buffers);
		await assert.rejects(overlay.write('a.ts', 'x', 'in editor'), (e: FileSystemError) => e.code === 'changed');
		assert.strictEqual(disk.text('a.ts'), 'on disk');
	});

	test('an editor cannot be used to change a file outside the workspace', async () => {
		const disk = new FakeFileSystem({ files: {} });
		const buffers = new FakeBuffers({ 'escape.txt': 'outside text' });
		const overlay = new OverlayFileSystem(disk, buffers);
		await assert.rejects(overlay.write('escape.txt', 'x', 'outside text'), (e: FileSystemError) => e.code === 'not_found');
		assert.deepStrictEqual(buffers.replaced, []);
	});

	test('an editor holding text from behind a link that leaves the workspace cannot get around the boundary', async function () {
		const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-overlay-'));
		try {
			const root = path.join(base, 'ws');
			fs.mkdirSync(root);
			fs.writeFileSync(path.join(base, 'secret.txt'), 'OUTSIDE');
			try {
				fs.symlinkSync(path.join(base, 'secret.txt'), path.join(root, 'escape.txt'));
			} catch {
				return this.skip();
			}
			const overlay = new OverlayFileSystem(new NodeFileSystem(root), new FakeBuffers({ 'escape.txt': 'OUTSIDE (open in an editor)' }));
			await assert.rejects(read(overlay, 'escape.txt'), (e: FileSystemError) => e.code === 'outside_workspace');
		} finally {
			fs.rmSync(base, { recursive: true, force: true });
		}
	});
});

suite('Secret-looking files open in an editor', () => {
	const SAVED = 'KEY=saved-secret';
	const UNSAVED = 'KEY=unsaved-secret';

	async function readEnv(decision: 'approve' | 'reject') {
		const disk = new FakeFileSystem({ files: { '.env': SAVED } });
		const buffers = new FakeBuffers({ '.env': UNSAVED });
		const provider = new FakeProvider([[{ toolCall: { name: 'read_file', input: { path: '.env' } } }], [{ text: 'done' }]]);
		const approval = new FakeApproval([decision]);
		await runChatTurn({
			provider,
			model: 'm',
			messages: [{ id: 'u', role: 'user', content: 'Show .env' }],
			events: new CollectingEventSink(),
			signal: new AbortController().signal,
			tools: new ToolRegistry(createReadTools(new OverlayFileSystem(disk, buffers))),
			approval,
		});
		return { provider, buffers, approval, disk };
	}

	test('with the user\'s approval the assistant gets the text as it is in the editor, not the saved text', async () => {
		const { provider, approval } = await readEnv('approve');
		assert.strictEqual(approval.requests.length, 1);
		const sent = JSON.stringify(provider.requests[1].messages);
		assert.ok(sent.includes(UNSAVED));
		assert.ok(!sent.includes(SAVED));
	});

	test('when the user rejects, neither the saved nor the unsaved text is returned, and no editor was asked', async () => {
		const { provider, buffers, disk } = await readEnv('reject');
		const sent = JSON.stringify(provider.requests[1].messages);
		assert.ok(!sent.includes(UNSAVED) && !sent.includes(SAVED));
		assert.deepStrictEqual(buffers.asked, []);
		assert.deepStrictEqual(disk.calls, []);
	});
});

suite('EditorBuffers (open documents)', () => {
	let dir: string;
	setup(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-buffers-'));
	});
	teardown(async () => {
		await vscode.commands.executeCommand('workbench.action.closeAllEditors');
		fs.rmSync(dir, { recursive: true, force: true });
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
			await vscode.window.showTextDocument(document);
			await vscode.commands.executeCommand('undo');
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

suite('OverlayFileSystem remove (undo of a created file)', () => {
	class Removable extends FakeFileSystem {
		removed: string[] = [];
		async remove(path: string, expect: string): Promise<void> {
			if (this.text(path) !== expect) {
				throw new FileSystemError('changed', 'changed');
			}
			this.removed.push(path);
		}
	}

	test('a file no editor holds goes to the disk adapter', async () => {
		const disk = new Removable({ files: { 'new.txt': 'text' } });
		await new OverlayFileSystem(disk, new FakeBuffers({})).remove('new.txt', 'text');
		assert.deepStrictEqual(disk.removed, ['new.txt']);
	});

	test('an editor that holds more than the assistant wrote blocks the delete, so the user\'s text is not lost', async () => {
		const disk = new Removable({ files: { 'new.txt': 'text' } });
		await assert.rejects(new OverlayFileSystem(disk, new FakeBuffers({ 'new.txt': 'text and unsaved lines' })).remove('new.txt', 'text'), (e: unknown) => e instanceof FileSystemError && e.code === 'changed');
		assert.deepStrictEqual(disk.removed, []);
	});

	test('an editor that holds exactly what the assistant wrote does not block it', async () => {
		const disk = new Removable({ files: { 'new.txt': 'text' } });
		await new OverlayFileSystem(disk, new FakeBuffers({ 'new.txt': 'text' })).remove('new.txt', 'text');
		assert.deepStrictEqual(disk.removed, ['new.txt']);
	});

	test('a disk adapter that cannot delete makes the delete fail instead of doing anything', async () => {
		const disk = new FakeFileSystem({ files: { 'new.txt': 'text' } });
		await assert.rejects(new OverlayFileSystem(disk, new FakeBuffers({})).remove('new.txt', 'text'), (e: unknown) => e instanceof FileSystemError && e.code === 'failed');
		assert.strictEqual(disk.text('new.txt'), 'text');
	});
});
