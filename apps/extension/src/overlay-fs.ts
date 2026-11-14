import type { DirEntry, FileContent, FileEdit, FileSystemPort, SearchQuery, SearchResult } from '@mittr/core';
import type { BufferPort } from './ports';

/**
 * Serves `read` from an open editor when there is one, so the assistant sees the text the user sees,
 * unsaved changes included; everything else goes to the real file system. The real file system is always
 * asked first, only to check the path (a link that leaves the workspace, a missing file, a folder), so an
 * editor holding text from outside the workspace can never get around the workspace boundary.
 * This is the only place that knows about editors. Searching reads the disk, not the editors.
 */
export class OverlayFileSystem implements FileSystemPort {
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

	applyEdit(edit: FileEdit): Promise<void> {
		return this.base.applyEdit(edit);
	}
}
