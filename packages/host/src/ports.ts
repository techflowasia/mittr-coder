import type { HostToWebview, KeyProviderId } from '@mittr/protocol';

/** Host capabilities the chat logic needs. None of these import `vscode`, so the logic is testable with fakes. */

export interface PanelPort {
	post(message: HostToWebview): void;
	/** Called with how many requests are waiting for the user, so the host can draw attention to the tab. */
	waiting?(count: number): void;
}

export interface SecretsPort {
	get(name: string): Promise<string | undefined>;
	set(name: string, value: string): Promise<void>;
	delete(name: string): Promise<void>;
}

/** Read-only settings. Keys are relative to the `mittrCoder.` section, for example `anthropic.baseUrl`. */
export interface SettingsPort {
	get(key: string): string | undefined;
	/** A numeric setting, or undefined when it is not set to a number. */
	getNumber(key: string): number | undefined;
}

export interface EditorSnapshot {
	/** URI scheme, `file` for files on disk. */
	scheme: string;
	fsPath: string;
	/** Path relative to a workspace folder; undefined when the file is outside every workspace folder. */
	relativePath?: string;
	isUntitled: boolean;
	text: string;
	/** Only set when the selection is non-empty. Lines are 1-based and inclusive. */
	selection?: { text: string; startLine: number; endLine: number };
}

export interface EditorPort {
	current(): EditorSnapshot | undefined;
}

/** Prompts the user. The key prompt must mask what is typed. */
export interface KeyPromptPort {
	pickProvider(): Promise<KeyProviderId | undefined>;
	askKey(provider: KeyProviderId): Promise<string | undefined>;
	info(message: string): void;
}

export interface SetupActionsPort {
	setKey(provider?: KeyProviderId): Promise<void>;
	openSettings(setting?: string): Promise<void>;
}

export interface LogPort {
	info(message: string): void;
}

/** The workspace's files for the `@` picker: workspace-relative paths with `/`, and whether the list may be incomplete. */
export interface FileListPort {
	list(): Promise<{ paths: string[]; incomplete: boolean }>;
}

/** Text currently open in an editor, by workspace-relative path (`/` separators). Unsaved changes included. */
export interface BufferPort {
	get(relativePath: string): string | undefined;
	/**
	 * Changes an open document so that its text becomes `text`, as one undoable edit made through the editor,
	 * but only if its text is still `expect`. A document that had no unsaved changes is saved afterwards; one
	 * that had keeps them, unsaved. `not_open` means no editor holds the file (any more).
	 */
	replace(relativePath: string, expect: string, text: string): Promise<'done' | 'changed' | 'not_open'>;
}
