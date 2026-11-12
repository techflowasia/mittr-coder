import type { AgentEvent, ApprovalDecision, ApprovalRequest } from '@mittr/protocol';

/** Host interfaces. Each host (VS Code, CLI, web) provides its own implementation. */

export interface SearchHit {
	path: string;
	line: number;
	text: string;
}

export interface FileEdit {
	path: string;
	/** Exact text to find. The edit must fail if it does not match exactly once. */
	search: string;
	replace: string;
}

export interface FileSystemPort {
	read(path: string): Promise<string>;
	list(dir: string): Promise<string[]>;
	search(query: string, glob?: string): Promise<SearchHit[]>;
	applyEdit(edit: FileEdit): Promise<void>;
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
	request(request: ApprovalRequest): Promise<ApprovalDecision>;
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
