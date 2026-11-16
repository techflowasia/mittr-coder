import { FileSystemError, type DirEntry, type FileContent, type FileSystemPort, type SearchQuery, type SearchResult } from '@mittr/core';
import type { RemovePort } from './checkpoints';
import type { BufferPort } from './ports';

/**
 * Serves `read` from an open editor (and sends a change to an open file through that editor) when there is one, so the assistant sees the text the user sees,
 * unsaved changes included; everything else goes to the real file system. The real file system is always
 * asked first, only to check the path (a link that leaves the workspace, a missing file, a folder), so an
 * editor holding text from outside the workspace can never get around the workspace boundary.
 * This is the only place that knows about editors. Searching reads the disk, not the editors.
 */
export class OverlayFileSystem implements FileSystemPort, RemovePort {
	constructor(
		private readonly base: FileSystemPort,
		private readonly buffers: BufferPort
	) {}

	async read(path: string, options: { maxBytes: number }): Promise<FileContent> {
		const onDisk = await this.base.read(path, options);
		const open = this.buffers.get(path);
		if (open === undefined) {
			return onDisk;
		}
		if (open.slice(0, 8000).includes('\0')) {
			return { text: '', binary: true, truncated: false };
		}
		return open.length > options.maxBytes
			? { text: open.slice(0, options.maxBytes), binary: false, truncated: true }
			: { text: open, binary: false, truncated: false };
	}

	list(dir: string): Promise<DirEntry[]> {
		return this.base.list(dir);
	}

	search(query: SearchQuery): Promise<SearchResult> {
		return this.base.search(query);
	}

	/**
	 * A change to a file that an editor holds goes through the editor, so the user can undo it and keeps any
	 * unsaved text; the text the user was shown is the editor's, and that is what `expect` is compared with.
	 * A file no editor holds, and every new file, goes to the real file system.
	 */
	async write(path: string, text: string, expect: string | null): Promise<void> {
		if (expect === null || this.buffers.get(path) === undefined) {
			return this.base.write(path, text, expect);
		}
		// The real file system checks the path first, so an editor can never be used to write outside the workspace.
		await this.base.read(path, { maxBytes: 1 });
		const outcome = await this.buffers.replace(path, expect, text);
		if (outcome === 'changed') {
			throw new FileSystemError('changed', `${path} is not as it was when the change was made.`);
		}
		if (outcome === 'not_open') {
			return this.base.write(path, text, expect);
		}
	}

	/**
	 * Only undo deletes, and only a file the assistant created. A file an editor holds must still have the
	 * text the assistant left, unsaved changes included, or the user's text would be lost with it.
	 */
	async remove(path: string, expect: string): Promise<void> {
		const open = this.buffers.get(path);
		if (open !== undefined && open !== expect) {
			throw new FileSystemError('changed', `${path} is not as it was when the change was made.`);
		}
		const base = this.base as Partial<RemovePort>;
		if (!base.remove) {
			throw new FileSystemError('failed', `Could not delete ${path}.`);
		}
		return base.remove(path, expect);
	}
}
