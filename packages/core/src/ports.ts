import type { AgentEvent, ApprovalDecision, ApprovalRequest } from '@mittr/protocol';

/** Host interfaces. Each host (VS Code, CLI, web) provides its own implementation. */

export interface SearchHit {
	path: string;
	line: number;
	text: string;
}

export interface FileContent {
	text: string;
	/** The file looks binary; `text` is then not meaningful. */
	binary: boolean;
	/** The file was larger than `maxBytes`, so `text` is only its beginning. */
	truncated: boolean;
}

export interface DirEntry {
	name: string;
	isDirectory: boolean;
}

export interface SearchQuery {
	/** Case-insensitive literal text, not a pattern. */
	query: string;
	/** Workspace-relative glob that paths must match. */
	glob?: string;
	/** Stop after this many hits, and report whether more existed. */
	limit: number;
	/** Paths for which this returns true must be skipped without being read. */
	exclude(path: string): boolean;
	signal?: AbortSignal;
}

export interface SearchResult {
	hits: SearchHit[];
	moreExist: boolean;
	/** The search stopped before it covered every file (too many files), so "no hits" proves nothing. */
	incomplete?: boolean;
}

/**
 * The workspace as the tools see it. Paths are relative to the workspace root and use `/`; the core has
 * already checked them lexically. Implementations enforce what only the real file system knows (links
 * that leave the workspace, binary content, ignore rules) and throw `FileSystemError` for failures.
 */
export interface FileSystemPort {
	/** Reads at most `maxBytes` of a file. */
	read(path: string, options: { maxBytes: number }): Promise<FileContent>;
	/** Lists one folder, leaving out ignored entries. `''` is the workspace root. */
	list(dir: string): Promise<DirEntry[]>;
	search(query: SearchQuery): Promise<SearchResult>;
	/**
	 * Writes `text` as the whole content of a file, but only if the file still has the text the caller's change
	 * was made from: `expect` is that exact text, or `null` when the file must not exist yet (a new file, whose
	 * missing folders are created). When the file is not as expected nothing is written and a `FileSystemError`
	 * with code `changed` is thrown.
	 */
	write(path: string, text: string, expect: string | null): Promise<void>;
}

export interface RunOptions {
	cwd?: string;
	timeoutMs?: number;
}

export interface RunResult {
	exitCode: number;
	output: string;
}

export interface TerminalPort {
	run(command: string, options?: RunOptions): Promise<RunResult>;
}

export interface ApprovalPort {
	/** Resolves with the user's decision. Resolving after `signal` aborts is harmless: the turn has moved on. */
	request(request: ApprovalRequest, signal: AbortSignal): Promise<ApprovalDecision>;
}

/** A question for the user, exactly as it will be shown (limits already applied). */
export interface UserQuestion {
	/** The tool call that is waiting. */
	callId: string;
	question: string;
	/** Suggested answers; the user may always give another. */
	options: string[];
	/** The question was cut to fit the limit. */
	shortened: boolean;
}

export type UserAnswer = { kind: 'answer'; text: string } | { kind: 'declined' };

export interface QuestionPort {
	ask(question: UserQuestion, signal: AbortSignal): Promise<UserAnswer>;
}

export interface EventSink {
	emit(event: AgentEvent): void;
}

export interface HostPorts {
	fs: FileSystemPort;
	terminal: TerminalPort;
	approval: ApprovalPort;
	events: EventSink;
}
