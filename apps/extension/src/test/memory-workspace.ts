import { FileSystemError, type DirEntry, type FileContent, type SearchQuery, type SearchResult } from '@mittr/core';
import type { CheckpointFiles } from '../checkpoints';

/** A small in-memory workspace with the safe delete, for tests of undo. Only what the edit tools and undo use. */
export class MemoryWorkspace implements CheckpointFiles {
	readonly files = new Map<string, string>();
	readonly removed: string[] = [];
	/** Called at the start of every write, so a test can change things while a change is being made. */
	beforeWrite?: (path: string) => void;

	constructor(initial: Record<string, string> = {}) {
		for (const [path, text] of Object.entries(initial)) {
			this.files.set(path, text);
		}
	}

	async read(path: string): Promise<FileContent> {
		const text = this.files.get(path);
		if (text === undefined) {
			throw new FileSystemError('not_found', `Not found: ${path}`);
		}
		return { text, binary: false, truncated: false };
	}

	async list(): Promise<DirEntry[]> {
		return [];
	}

	async search(_query: SearchQuery): Promise<SearchResult> {
		return { hits: [], moreExist: false };
	}

	async write(path: string, text: string, expect: string | null): Promise<void> {
		this.beforeWrite?.(path);
		const current = this.files.get(path);
		if (expect === null ? current !== undefined : current === undefined) {
			throw new FileSystemError(expect === null ? 'changed' : 'not_found', `${path} is not as expected.`);
		}
		if (expect !== null && current !== expect) {
			throw new FileSystemError('changed', `${path} is not as it was when the change was made.`);
		}
		this.files.set(path, text);
	}

	async remove(path: string, expect: string): Promise<void> {
		const current = this.files.get(path);
		if (current === undefined) {
			throw new FileSystemError('not_found', `Not found: ${path}`);
		}
		if (current !== expect) {
			throw new FileSystemError('changed', `${path} is not as it was when the change was made.`);
		}
		this.files.delete(path);
		this.removed.push(path);
	}
}
