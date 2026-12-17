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

/** One problem the editor reports for a file. Paths are relative to the workspace root and use `/`; positions are 1-based. */
export interface DiagnosticItem {
	path: string;
	line: number;
	column: number;
	/** 1-based last line of the problem's range, when the host knows it. Missing means the range ends on `line`. */
	endLine?: number;
	severity: 'error' | 'warning' | 'info' | 'hint';
	message: string;
	source?: string;
	code?: string;
}

/**
 * What the editor knows is wrong, as it stands now (unsaved text included). The host returns only files that
 * are on disk inside the workspace; the core applies the rest of the policy (secret-looking names, severity,
 * limits). With a `path` only that file's problems are wanted.
 */
export interface DiagnosticsPort {
	get(options: { path?: string }): Promise<DiagnosticItem[]>;
}

export interface RunOptions {
	/** Working directory. The host decides what the default is (the workspace root). */
	cwd?: string;
	/** The command is stopped, with everything it started, after this long. */
	timeoutMs: number;
	/** The command is stopped, with everything it started, when this aborts. */
	signal: AbortSignal;
}

export interface RunResult {
	/** `null` when the command was ended by a signal (a timeout, a stop, or something else killing it). */
	exitCode: number | null;
	/** Standard output and standard error together, in the order they arrived. */
	output: string;
	/** Characters of the start of the output the host dropped to save memory. */
	omitted: number;
	timedOut: boolean;
	cancelled: boolean;
}

/**
 * Runs one shell command on the user's computer, with no input. The host decides the environment the command
 * sees. Throws `TerminalError` when the command cannot be started.
 */
export interface TerminalPort {
	run(command: string, options: RunOptions): Promise<RunResult>;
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
