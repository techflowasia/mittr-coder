import * as path from 'path';
import * as vscode from 'vscode';
import type { ProviderId } from '@mittr/protocol';
import type {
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
export function settingsAdapter(): SettingsPort {
	return {
		get: (key) => {
			const value = vscode.workspace.getConfiguration('mittrCoder').get<string>(key);
			return value && value.trim() ? value : undefined;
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
