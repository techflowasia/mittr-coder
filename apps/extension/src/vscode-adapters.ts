import * as path from 'path';
import * as vscode from 'vscode';
import { FileSystemError, type DiagnosticItem, type DiagnosticsPort } from '@mittr/core';
import { isSettingKey, type KeyProviderId, type SettingKey, type SettingValue } from '@mittr/protocol';
import {
	readAutoApproveSettings,
	readMcpConfig,
	type AutoApproveSettings,
	type BufferPort,
	type ConfirmPort,
	type EditorPort,
	type EditorSnapshot,
	type FileListPort,
	type KeyPromptPort,
	type McpConfig,
	type SecretsPort,
	type SettingsPort,
	type SettingsStorePort,
	type SetupActionsPort,
	type StoredSetting,
} from '@mittr/host';

export function secretsAdapter(secrets: vscode.SecretStorage): SecretsPort {
	return {
		get: async (name) => secrets.get(name),
		set: async (name, value) => secrets.store(name, value),
		delete: async (name) => secrets.delete(name),
	};
}

/** Subscribe to changes for one SecretStorage key. Payloads intentionally contain no secret value. */
export function onSecretChanged(secrets: vscode.SecretStorage, key: string, listener: () => void): vscode.Disposable {
	return secrets.onDidChange((event) => {
		if (event.key === key) {
			listener();
		}
	});
}

/** Reads `mittrCoder.<key>` and treats an empty string as unset. */
/**
 * The auto-approve settings from the user's own level only, read at the moment they are asked for. A value in a
 * workspace or a folder is never used (the settings are also declared with application scope, so the editor
 * does not take them there at all).
 */
export function autoApproveSettings(): AutoApproveSettings {
	const config = vscode.workspace.getConfiguration('mittrCoder');
	return readAutoApproveSettings((key) => config.inspect(key));
}

/** The user's MCP servers from their own settings level only, read at the moment they are asked for. */
export function mcpConfig(): McpConfig {
	const config = vscode.workspace.getConfiguration('mittrCoder');
	return readMcpConfig((key) => config.inspect(key));
}

export function settingsAdapter(): SettingsPort {
	return {
		get: (key) => {
			const value = vscode.workspace.getConfiguration('mittrCoder').get<string>(key);
			return value && value.trim() ? value : undefined;
		},
		getNumber: (key) => {
			const value = vscode.workspace.getConfiguration('mittrCoder').get<unknown>(key);
			return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
		},
	};
}

/** Settings the editor takes only from the user's own level, so a workspace value is never read for them. */
const USER_LEVEL_ONLY: readonly SettingKey[] = ['suggestions.enabled', 'mittr.environment', 'autoApprove.editFile', 'autoApprove.createFile', 'autoApprove.commands'];

/**
 * The user's explicit preference for suggested next prompts. `undefined` means unset, so the host can apply the
 * signed-in default without treating the manifest's static `false` as an explicit opt-out. Workspace and folder
 * values are ignored because this setting is application-scoped and user-level only.
 */
export function suggestionPreference(): boolean | undefined {
	const value = vscode.workspace.getConfiguration('mittrCoder').inspect<unknown>('suggestions.enabled')?.globalValue;
	return value === true || value === false ? value : undefined;
}

/**
 * The writable settings of the Settings page. `read` gives the value in use: the user's own for a setting that only the
 * user level can set, the effective one for the rest, with a flag when a workspace or folder also sets it. `write`
 * stores at the user's own level and nowhere else, and only a key from the page's fixed list.
 */
export function settingsStore(): SettingsStorePort {
	return {
		read: (key): StoredSetting => {
			const info = vscode.workspace.getConfiguration('mittrCoder').inspect<unknown>(key);
			if (USER_LEVEL_ONLY.includes(key)) {
				return { value: info?.globalValue ?? info?.defaultValue, overridden: false };
			}
			const overridden = info?.workspaceValue !== undefined || info?.workspaceFolderValue !== undefined;
			const value = info?.workspaceFolderValue ?? info?.workspaceValue ?? info?.globalValue ?? info?.defaultValue;
			return { value, overridden };
		},
		mcp: () => {
			const config = readMcpConfig((key) => vscode.workspace.getConfiguration('mittrCoder').inspect(key));
			return { names: config.servers.map((server) => server.name), invalid: config.invalid.length };
		},
		write: async (key: SettingKey, value: SettingValue) => {
			if (!isSettingKey(key)) {
				throw new Error('That setting cannot be changed here.');
			}
			await vscode.workspace.getConfiguration('mittrCoder').update(key, value, vscode.ConfigurationTarget.Global);
		},
		openSetting: async (target) => {
			await vscode.commands.executeCommand('workbench.action.openSettings', target === 'mcp' ? 'mittrCoder.mcp.servers' : 'mittrCoder');
		},
	};
}

/** A dialog the page cannot answer: only a click on the agreeing button counts, and closing it is a refusal. */
export const confirmDialog: ConfirmPort = {
	async confirm({ title, detail, action }) {
		const choice = await vscode.window.showWarningMessage(title, { modal: true, detail }, action);
		return choice === action;
	},
};

/**
 * The active text editor. When the chat tab itself has focus VS Code reports no active text editor,
 * so this remembers the last one for as long as its document stays open.
 */
/**
 * What one editor shows now: its document and, when text is selected, the selection with 1-based lines. A selection
 * that ends at the start of a line does not count that line. The chat's live chips and the editor quick actions both
 * use this, so they agree on the lines.
 */
export function editorSnapshot(editor: vscode.TextEditor): EditorSnapshot {
	const { document, selection } = editor;
	const folder = vscode.workspace.getWorkspaceFolder(document.uri);
	const relative = folder ? path.relative(folder.uri.fsPath, document.uri.fsPath) : undefined;
	const snapshot: EditorSnapshot = {
		scheme: document.uri.scheme,
		fsPath: document.uri.fsPath,
		relativePath: relative === undefined ? undefined : relative.split(path.sep).join('/'),
		isUntitled: document.isUntitled,
		text: document.getText(),
	};
	if (!selection.isEmpty) {
		const endLine =
			selection.end.character === 0 && selection.end.line > selection.start.line
				? selection.end.line
				: selection.end.line + 1;
		snapshot.selection = {
			text: document.getText(selection),
			startLine: selection.start.line + 1,
			endLine,
		};
	}
	return snapshot;
}

export class EditorTracker implements EditorPort, vscode.Disposable {
	private last: vscode.TextEditor | undefined = vscode.window.activeTextEditor;
	private readonly subscription: vscode.Disposable;

	constructor() {
		this.subscription = vscode.window.onDidChangeActiveTextEditor((editor) => {
			if (editor) {
				this.last = editor;
			}
		});
	}

	current(): EditorSnapshot | undefined {
		const editor = vscode.window.activeTextEditor ?? this.last;
		if (!editor || editor.document.isClosed) {
			return undefined;
		}
		return editorSnapshot(editor);
	}

	dispose(): void {
		this.subscription.dispose();
	}
}

const PROVIDER_LABELS: Array<{ label: string; id: KeyProviderId }> = [
	{ label: 'Anthropic', id: 'anthropic' },
	{ label: 'OpenAI-compatible', id: 'openai-compatible' },
];

export const keyPrompt: KeyPromptPort = {
	async pickProvider() {
		const picked = await vscode.window.showQuickPick(PROVIDER_LABELS, { placeHolder: 'Choose a provider' });
		return picked?.id;
	},
	async askKey(provider) {
		return vscode.window.showInputBox({
			prompt: `API key for ${provider}`,
			password: true,
			ignoreFocusOut: true,
		});
	},
	info(message) {
		void vscode.window.showInformationMessage(message);
	},
};

export function setupActions(setKey: (provider?: KeyProviderId) => Promise<void>): SetupActionsPort {
	return {
		setKey,
		openSettings: async (setting) => {
			await vscode.commands.executeCommand('workbench.action.openSettings', setting ?? 'mittrCoder');
		},
	};
}

/**
 * Text of documents open in the editor, found by workspace-relative path. Closed and non-file documents
 * are ignored. Paths are compared case-insensitively on Windows and macOS, where the file system is.
 */
export class EditorBuffers implements BufferPort {
	constructor(private readonly rootFsPath: string | undefined) {}

	get(relativePath: string): string | undefined {
		return this.find(relativePath)?.getText();
	}

	async replace(relativePath: string, expect: string, text: string): Promise<'done' | 'changed' | 'not_open'> {
		const document = this.find(relativePath);
		if (!document) {
			return 'not_open';
		}
		const current = document.getText();
		if (current !== expect) {
			return 'changed';
		}
		// Only the part that differs is replaced, so the cursor, folds, and the rest of the undo history stay put.
		let start = 0;
		while (start < current.length && start < text.length && current[start] === text[start]) {
			start++;
		}
		let end = 0;
		while (end < current.length - start && end < text.length - start && current[current.length - 1 - end] === text[text.length - 1 - end]) {
			end++;
		}
		const wasDirty = document.isDirty;
		const edit = new vscode.WorkspaceEdit();
		edit.replace(document.uri, new vscode.Range(document.positionAt(start), document.positionAt(current.length - end)), text.slice(start, text.length - end));
		if (!(await vscode.workspace.applyEdit(edit))) {
			throw new FileSystemError('failed', `The editor did not accept the change to ${relativePath}.`);
		}
		if (!wasDirty) {
			await document.save();
		}
		return 'done';
	}

	private find(relativePath: string): vscode.TextDocument | undefined {
		if (!this.rootFsPath) {
			return undefined;
		}
		const wanted = this.normalize(path.resolve(this.rootFsPath, ...relativePath.split('/')));
		for (const document of vscode.workspace.textDocuments) {
			if (document.isClosed || document.uri.scheme !== 'file') {
				continue;
			}
			if (this.normalize(path.resolve(document.uri.fsPath)) === wanted) {
				return document;
			}
		}
		return undefined;
	}

	private normalize(fsPath: string): string {
		return process.platform === 'win32' || process.platform === 'darwin' ? fsPath.toLowerCase() : fsPath;
	}
}

/**
 * The glob that keeps dependency and version-control folders, and what the editor itself hides from search, out of
 * the picker's scan. An explicit exclude replaces the editor's defaults, so they are added back here.
 */
export function excludeGlob(...settings: Array<Record<string, unknown> | undefined>): string {
	const globs = new Set<string>(['**/node_modules/**', '**/.git/**']);
	for (const setting of settings) {
		for (const [glob, on] of Object.entries(setting ?? {})) {
			if (on === true && glob.trim() !== '') {
				globs.add(glob);
			}
		}
	}
	return `{${[...globs].join(',')}}`;
}

const SCAN_LIMIT = 2_000;
const LIST_CACHE_MS = 5_000;

/** The workspace's files for the `@` picker, from the editor's own file search, cached for a few seconds. */
export class WorkspaceFileLister implements FileListPort {
	private cache: { root: string; at: number; value: { paths: string[]; incomplete: boolean } } | undefined;

	constructor(
		private readonly getRoot: () => string | undefined,
		private readonly now: () => number = Date.now
	) {}

	async list(): Promise<{ paths: string[]; incomplete: boolean }> {
		const root = this.getRoot();
		if (!root) {
			return { paths: [], incomplete: false };
		}
		if (this.cache && this.cache.root === root && this.now() - this.cache.at < LIST_CACHE_MS) {
			return this.cache.value;
		}
		const config = vscode.workspace.getConfiguration();
		const uris = await vscode.workspace.findFiles('**/*', excludeGlob(config.get('files.exclude'), config.get('search.exclude')), SCAN_LIMIT);
		const paths: string[] = [];
		for (const uri of uris) {
			const relative = path.relative(root, uri.fsPath);
			if (relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)) {
				paths.push(relative.split(path.sep).join('/'));
			}
		}
		const value = { paths, incomplete: uris.length >= SCAN_LIMIT };
		this.cache = { root, at: this.now(), value };
		return value;
	}
}

const SEVERITY: Record<number, DiagnosticItem['severity']> = {
	[vscode.DiagnosticSeverity.Error]: 'error',
	[vscode.DiagnosticSeverity.Warning]: 'warning',
	[vscode.DiagnosticSeverity.Information]: 'info',
	[vscode.DiagnosticSeverity.Hint]: 'hint',
};

/**
 * What the editor reports, from `languages.getDiagnostics` (so unsaved text is reflected). Only documents that are
 * files on disk inside the workspace are returned, with workspace-relative paths and 1-based positions.
 */
export function diagnosticsAdapter(getRoot: () => string | undefined): DiagnosticsPort {
	return {
		async get(options) {
			const root = getRoot();
			if (!root) {
				return [];
			}
			const entries: Array<[vscode.Uri, vscode.Diagnostic[]]> = options.path
				? [(() => { const uri = vscode.Uri.file(path.join(root, ...options.path.split('/'))); return [uri, vscode.languages.getDiagnostics(uri)] as [vscode.Uri, vscode.Diagnostic[]]; })()]
				: vscode.languages.getDiagnostics();
			const items: DiagnosticItem[] = [];
			for (const [uri, diagnostics] of entries) {
				if (uri.scheme !== 'file') {
					continue;
				}
				const relative = path.relative(root, uri.fsPath);
				if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
					continue;
				}
				for (const d of diagnostics) {
					const code = typeof d.code === 'object' && d.code !== null ? String(d.code.value) : d.code !== undefined ? String(d.code) : undefined;
					items.push({
						path: relative.split(path.sep).join('/'),
						line: d.range.start.line + 1,
						column: d.range.start.character + 1,
						...(d.range.end.line > d.range.start.line ? { endLine: d.range.end.line + 1 } : {}),
						severity: SEVERITY[d.severity] ?? 'error',
						message: d.message,
						...(d.source ? { source: d.source } : {}),
						...(code !== undefined ? { code } : {}),
					});
				}
			}
			return items;
		},
	};
}
