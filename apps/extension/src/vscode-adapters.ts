import * as path from 'path';
import * as vscode from 'vscode';
import { FileSystemError } from '@mittr/core';
import type { ProviderId } from '@mittr/protocol';
import { readAutoApproveSettings, type AutoApproveSettings } from './auto-approve';
import type {
	BufferPort,
	EditorPort,
	EditorSnapshot,
	KeyPromptPort,
	SecretsPort,
	SetupActionsPort,
	SettingsPort,
} from './ports';

export function secretsAdapter(secrets: vscode.SecretStorage): SecretsPort {
	return {
		get: async (name) => secrets.get(name),
		set: async (name, value) => secrets.store(name, value),
		delete: async (name) => secrets.delete(name),
	};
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

/**
 * The active text editor. When the chat tab itself has focus VS Code reports no active text editor,
 * so this remembers the last one for as long as its document stays open.
 */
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

	dispose(): void {
		this.subscription.dispose();
	}
}

const PROVIDER_LABELS: Array<{ label: string; id: ProviderId }> = [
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

export function setupActions(setKey: (provider?: ProviderId) => Promise<void>): SetupActionsPort {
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
