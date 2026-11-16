import type { ApprovalPort } from '@mittr/core';
import type { ApprovalDecision, ApprovalRequest, AutoApproveKind } from '@mittr/protocol';

/** Most calls approved without asking for one message of the user; after that every call asks. */
export const AUTO_APPROVE_MESSAGE_LIMIT = 20;
const COMMAND_ENTRY_LIMIT = 50;
const COMMAND_ENTRY_MAX_CHARS = 200;

/** What the user's own settings say. Everything is off or empty unless the user turned it on. */
export interface AutoApproveSettings {
	editFile: boolean;
	createFile: boolean;
	/** Whole command texts that run without a question. Only simple entries are ever kept. */
	commands: string[];
}

export const AUTO_APPROVE_OFF: AutoApproveSettings = { editFile: false, createFile: false, commands: [] };

/** What `WorkspaceConfiguration.inspect` returns, by level. Only `globalValue` (the user's own) is ever used. */
export interface Inspected {
	globalValue?: unknown;
	workspaceValue?: unknown;
	workspaceFolderValue?: unknown;
	defaultValue?: unknown;
}

/**
 * Simple means one line, 1 to 200 characters, only letters, digits, spaces, and `_ . / : = @ % + , -`, with no
 * space at either end. Nothing in that set can chain, quote, redirect, or substitute, so an entry can only ever
 * stand for the plain command it spells.
 */
export function isSimpleCommand(entry: unknown): entry is string {
	return typeof entry === 'string' && entry.length <= COMMAND_ENTRY_MAX_CHARS && /^[A-Za-z0-9_./:=@%+,-]([A-Za-z0-9_./:=@%+, -]*[A-Za-z0-9_./:=@%+,-])?$/.test(entry);
}

/**
 * Reads the three settings from the user's own level only: a value set in a workspace or a folder is ignored,
 * whatever the editor allowed. A value of the wrong type counts as off (or as an empty list).
 */
export function readAutoApproveSettings(inspect: (key: string) => Inspected | undefined): AutoApproveSettings {
	const user = (key: string): unknown => inspect(key)?.globalValue;
	const commands = user('autoApprove.commands');
	const kept: string[] = [];
	if (Array.isArray(commands)) {
		for (const entry of commands) {
			if (isSimpleCommand(entry) && !kept.includes(entry)) {
				kept.push(entry);
				if (kept.length === COMMAND_ENTRY_LIMIT) {
					break;
				}
			}
		}
	}
	return { editFile: user('autoApprove.editFile') === true, createFile: user('autoApprove.createFile') === true, commands: kept };
}

export interface AutoApprovePolicyOptions {
	settings: () => AutoApproveSettings;
	/** Whether the workspace is trusted. Asked on every request. */
	trusted: () => boolean;
}

/**
 * Decides, for each request, whether the user's own settings approve it in advance. It never decides for a read
 * of a secret-looking file or for any kind it does not list, never in a workspace that is not trusted, never
 * while the user has paused it, and never after the limit for one message. The settings are read on every
 * request, so a change takes effect at once. No `vscode` here.
 */
export class AutoApprovePolicy {
	paused = false;
	private count = 0;
	private capNotice = false;

	constructor(private readonly options: AutoApprovePolicyOptions) {}

	/** A new message from the user: the count starts again. */
	startMessage(): void {
		this.count = 0;
		this.capNotice = false;
	}

	/** The kinds the settings approve in advance right now (empty when untrusted), whether or not it is paused. */
	kinds(): AutoApproveKind[] {
		if (!this.options.trusted()) {
			return [];
		}
		const s = this.options.settings();
		return [...(s.editFile ? (['edit_file'] as const) : []), ...(s.createFile ? (['create_file'] as const) : []), ...(s.commands.length > 0 ? (['commands'] as const) : [])];
	}

	/** True once, when the limit stopped an approval that the settings would otherwise have given. */
	takeCapNotice(): boolean {
		const was = this.capNotice;
		this.capNotice = false;
		return was;
	}

	decide(request: ApprovalRequest): 'auto' | 'ask' {
		if (this.paused || !this.options.trusted() || !this.covered(request)) {
			return 'ask';
		}
		if (this.count >= AUTO_APPROVE_MESSAGE_LIMIT) {
			this.capNotice = true;
			return 'ask';
		}
		this.count++;
		return 'auto';
	}

	private covered(request: ApprovalRequest): boolean {
		const s = this.options.settings();
		switch (request.kind) {
			case 'edit_file':
				return s.editFile;
			case 'create_file':
				return s.createFile;
			case 'run_command':
				return request.command !== undefined && s.commands.includes(request.command.text);
			default:
				// secret_read, and any kind added later, is never approved in advance until it is added here on purpose
				return false;
		}
	}
}

/**
 * The approval port the loop sees. It answers `approve` itself for a request the policy approves in advance,
 * telling its owner so the card can be marked, and hands every other request to the queue of cards unchanged.
 */
export class AutoApprovingPort implements ApprovalPort {
	constructor(
		private readonly inner: ApprovalPort,
		private readonly policy: AutoApprovePolicy,
		private readonly onAuto: (request: ApprovalRequest) => void
	) {}

	request(request: ApprovalRequest, signal: AbortSignal): Promise<ApprovalDecision> {
		if (!signal.aborted && this.policy.decide(request) === 'auto') {
			this.onAuto(request);
			return Promise.resolve('approve');
		}
		return this.inner.request(request, signal);
	}
}
