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
	constructor(private readonly open: Record<string, string>) {}
	get(relativePath: string): string | undefined {
		this.asked.push(relativePath);
		return this.open[relativePath];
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

	test('list, search and edits go straight to the real file system', async () => {
		const disk = new FakeFileSystem({ files: { 'a.ts': 'needle' } });
		const overlay = new OverlayFileSystem(disk, new FakeBuffers({ 'a.ts': 'unsaved only text' }));
		assert.deepStrictEqual((await overlay.list('')).map((e) => e.name), ['a.ts']);
		const found = await overlay.search({ query: 'needle', limit: 5, exclude: () => false });
		assert.deepStrictEqual(found.hits.map((h) => h.path), ['a.ts'], 'searching reads the disk');
		await assert.rejects(overlay.applyEdit({ path: 'a.ts', search: '', replace: '' }));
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

	test('knows nothing without a workspace root and ignores paths that are not open', () => {
		assert.strictEqual(new EditorBuffers(undefined).get('a.ts'), undefined);
		assert.strictEqual(new EditorBuffers(dir).get('missing.ts'), undefined);
	});
});
