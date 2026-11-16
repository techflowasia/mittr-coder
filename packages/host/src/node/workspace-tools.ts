import {
	ToolRegistry,
	createDiagnosticsTool,
	createReadTools,
	TerminalError,
	type DiagnosticsPort,
	type DirEntry,
	type FileContent,
	type FileSystemPort,
	type RunOptions,
	type RunResult,
	type SearchQuery,
	type SearchResult,
	type TerminalPort,
} from '@mittr/core';
import { NodeFileSystem, noWorkspaceFileSystem } from './node-fs';
import { NodeTerminal } from './node-terminal';
import { OverlayFileSystem } from '../overlay-fs';
import type { RemovePort } from '../checkpoints';
import type { BufferPort } from '../ports';

/**
 * The workspace as it is right now. The root is looked up on every call, so opening or closing a folder while
 * the chat tab is open takes effect at once: no folder means every tool says no workspace is open. Only the
 * first workspace folder is used. Open editors win over the disk when a file is read.
 */
export class CurrentWorkspaceFileSystem implements FileSystemPort, RemovePort {
	private current: { root: string | undefined; port: FileSystemPort & RemovePort } | undefined;

	constructor(
		private readonly getRoot: () => string | undefined,
		private readonly makeBuffers: (root: string) => BufferPort
	) {}

	read(path: string, options: { maxBytes: number }): Promise<FileContent> {
		return this.port().read(path, options);
	}

	list(dir: string): Promise<DirEntry[]> {
		return this.port().list(dir);
	}

	search(query: SearchQuery): Promise<SearchResult> {
		return this.port().search(query);
	}

	write(path: string, text: string, expect: string | null): Promise<void> {
		return this.port().write(path, text, expect);
	}

	remove(path: string, expect: string): Promise<void> {
		return this.port().remove(path, expect);
	}

	private port(): FileSystemPort & RemovePort {
		const root = this.getRoot();
		if (!this.current || this.current.root !== root) {
			this.current = {
				root,
				port: root ? new OverlayFileSystem(new NodeFileSystem(root), this.makeBuffers(root)) : noWorkspaceFileSystem(),
			};
		}
		return this.current.port;
	}
}

/**
 * Runs commands in the workspace folder as it is right now: the root is looked up on every call, so closing the
 * folder takes effect at once and no folder means every call says so.
 */
export class CurrentWorkspaceTerminal implements TerminalPort {
	constructor(
		private readonly getRoot: () => string | undefined,
		private readonly env: NodeJS.ProcessEnv = process.env
	) {}

	run(command: string, options: RunOptions): Promise<RunResult> {
		const root = this.getRoot();
		if (!root) {
			return Promise.reject(new TerminalError('No workspace is open.'));
		}
		return new NodeTerminal(root, this.env).run(command, options);
	}
}

/** Whether commands can be run on this system: they need `/bin/sh` and process groups, so not on Windows. */
export function commandsSupported(platform: string = process.platform): boolean {
	return platform !== 'win32';
}

/** The read-only workspace tools (and the diagnostics tool when the host can read diagnostics). The tools that change files are `createEditTools`, offered by the controller. */
export function createWorkspaceTools(files: FileSystemPort, diagnostics?: DiagnosticsPort): ToolRegistry {
	return new ToolRegistry([...createReadTools(files), ...(diagnostics ? [createDiagnosticsTool(diagnostics)] : [])]);
}
