import { FileSystemError, type DirEntry, type FileContent, type FileSystemPort, type SearchQuery, type SearchResult } from '@mittr/core';
import type { CheckpointView } from '@mittr/protocol';

/** The most replies with changes that can be undone, newest first. */
export const MAX_CHECKPOINTS = 10;
/** The most characters of file text (before and after, all files, all kept replies) held in memory. */
export const CHECKPOINT_CHAR_LIMIT = 10_000_000;

/**
 * Deleting a file the assistant created. It is not part of the core file port, on purpose: nothing the assistant
 * can call may delete a file, and only undo reaches this. `expect` is the text the file must still have.
 */
export interface RemovePort {
	remove(path: string, expect: string): Promise<void>;
}

/** What undo needs from the workspace: the file system the tools use, plus the safe delete. */
export type CheckpointFiles = FileSystemPort & RemovePort;

/** One file the assistant changed in a reply. `before` is `null` when the assistant created the file. */
interface Entry {
	path: string;
	before: string | null;
	after: string;
}

interface Checkpoint {
	id: string;
	entries: Entry[];
	commandRan: boolean;
	mcpRan: boolean;
	size: number;
}

/**
 * Passes everything to the real file system and tells `onWrite` about each write that succeeded. A write
 * carries exactly what is needed: `expect` is the text before (or `null` for a new file) and `text` is the text after.
 */
export class RecordingFileSystem implements FileSystemPort {
	constructor(
		private readonly inner: FileSystemPort,
		private readonly onWrite: (path: string, before: string | null, after: string) => void
	) {}

	read(path: string, options: { maxBytes: number }): Promise<FileContent> {
		return this.inner.read(path, options);
	}

	list(dir: string): Promise<DirEntry[]> {
		return this.inner.list(dir);
	}

	search(query: SearchQuery): Promise<SearchResult> {
		return this.inner.search(query);
	}

	async write(path: string, text: string, expect: string | null): Promise<void> {
		await this.inner.write(path, text, expect);
		this.onWrite(path, expect, text);
	}
}

export interface UndoReport {
	/** Files put back, in the order they were undone. */
	done: Array<{ path: string; action: 'restore' | 'delete' }>;
	/** Files left as they are, with the reason in words. */
	skipped: Array<{ path: string; reason: string }>;
}

/** How a reply ended, as far as undo is concerned. */
export type CheckpointOutcome = 'none' | 'saved' | 'too_large';

/** Why a file was left alone, in words for the user. */
function reasonFor(error: unknown): string {
	if (error instanceof FileSystemError) {
		switch (error.code) {
			case 'changed':
				return 'it was changed after the assistant\'s edit';
			case 'not_found':
				return 'it no longer exists';
			case 'outside_workspace':
				return 'it is outside the workspace';
			case 'no_workspace':
				return 'no folder is open';
			default:
				return error.message;
		}
	}
	return 'it could not be changed';
}

/**
 * What the assistant changed, reply by reply, kept in memory so the newest reply can be taken back. It holds file
 * text, so nothing here is ever saved, logged, or sent to the chat UI: `view` gives paths and actions only.
 */
export class CheckpointStore {
	private stack: Checkpoint[] = [];
	private open: Map<string, Entry> | undefined;

	constructor(private readonly newId: () => string) {}

	/** The file system for the tools: the same one, with every write noted for the reply in progress. */
	wrap(fs: FileSystemPort): FileSystemPort {
		return new RecordingFileSystem(fs, (path, before, after) => this.record(path, before, after));
	}

	/** A reply starts. Writes are noted from here until `end`. */
	begin(): void {
		this.open = new Map();
	}

	record(path: string, before: string | null, after: string): void {
		if (!this.open) {
			return;
		}
		const known = this.open.get(path);
		if (known) {
			known.after = after;
		} else {
			this.open.set(path, { path, before, after });
		}
	}

	/** The reply is over, however it ended. Keeps its changes (if any) as the newest checkpoint. */
	end(commandRan: boolean, mcpRan = false): CheckpointOutcome {
		const open = this.open;
		this.open = undefined;
		// A file that ended up as it began has nothing to undo.
		const entries = [...(open?.values() ?? [])].filter((e) => e.before !== e.after);
		if (entries.length === 0) {
			return 'none';
		}
		const size = entries.reduce((sum, e) => sum + (e.before?.length ?? 0) + e.after.length, 0);
		if (size > CHECKPOINT_CHAR_LIMIT) {
			return 'too_large';
		}
		this.stack.push({ id: this.newId(), entries, commandRan, mcpRan, size });
		let total = this.stack.reduce((sum, c) => sum + c.size, 0);
		while (this.stack.length > MAX_CHECKPOINTS || total > CHECKPOINT_CHAR_LIMIT) {
			total -= this.stack.shift()!.size;
		}
		return 'saved';
	}

	/** The newest checkpoint as the chat shows it: paths and actions, never text. */
	view(): CheckpointView | undefined {
		const newest = this.stack[this.stack.length - 1];
		return newest
			? {
					id: newest.id,
					files: newest.entries.map((e) => ({ path: e.path, action: e.before === null ? 'delete' : 'restore' })),
					commandRan: newest.commandRan,
					...(newest.mcpRan ? { mcpRan: true as const } : {}),
				}
			: undefined;
	}

	/**
	 * Takes back the newest checkpoint if `id` names it; anything else does nothing. Each file is put back only if
	 * it still has what the assistant left; otherwise it is left alone and reported. The checkpoint is used up
	 * either way, so a second request cannot repeat it.
	 */
	async undo(id: string, files: CheckpointFiles): Promise<UndoReport | undefined> {
		const newest = this.stack[this.stack.length - 1];
		if (!newest || newest.id !== id) {
			return undefined;
		}
		this.stack.pop();
		const report: UndoReport = { done: [], skipped: [] };
		for (const entry of [...newest.entries].reverse()) {
			try {
				if (entry.before === null) {
					await files.remove(entry.path, entry.after);
					report.done.push({ path: entry.path, action: 'delete' });
				} else {
					await files.write(entry.path, entry.before, entry.after);
					report.done.push({ path: entry.path, action: 'restore' });
				}
			} catch (error) {
				report.skipped.push({ path: entry.path, reason: reasonFor(error) });
			}
		}
		return report;
	}

	clear(): void {
		this.stack = [];
		this.open = undefined;
	}
}

const control = /\p{Cc}/gu;
const clean = (text: string) => text.replace(control, ' ');

function names(paths: string[]): string {
	const shown = paths.slice(0, 5).map(clean);
	return paths.length > 5 ? `${shown.join(', ')} and ${paths.length - 5} more` : shown.join(', ');
}

/** What the chat says after an undo. */
export function describeUndo(report: UndoReport): string {
	const left = report.skipped.map((s) => `${clean(s.path)} (${s.reason})`);
	if (report.done.length === 0) {
		return `Nothing was undone. Left alone: ${left.join('; ')}.`;
	}
	const done = `Undid the assistant's changes to ${names(report.done.map((d) => d.path))}.`;
	return left.length ? `${done} Left alone: ${left.join('; ')}.` : done;
}

/** What the assistant is told with the user's next message, in the host's own words. */
export function undoNote(report: UndoReport): string {
	const done = report.done.length
		? `The user undid your changes to ${names(report.done.map((d) => d.path))}: those files are as they were before your change.`
		: 'The user tried to undo your changes but nothing was undone.';
	const left = report.skipped.length ? ` Left as they are: ${report.skipped.map((s) => `${clean(s.path)} (${s.reason})`).join('; ')}.` : '';
	return `${done}${left}`;
}
