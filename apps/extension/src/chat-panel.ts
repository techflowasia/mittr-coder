import * as path from 'path';
import * as vscode from 'vscode';
import { createCommandTool, createEditTools } from '@mittr/core';
import type { HostToWebview, ProviderId } from '@mittr/protocol';
import { CheckpointStore } from './checkpoints';
import { McpHost } from './mcp-host';
import { systemPromptFor } from './modes';
import { PANEL_TITLE, WAITING_MESSAGE, shouldNotify, waitingTitle } from './attention';
import { ChatController } from './controller';
import { ConversationStore } from './history-store';
import { NodeFiles } from './node-history-files';
import { KeyStore, runSetKeyFlow } from './keys';
import { EditorBuffers, EditorTracker, WorkspaceFileLister, autoApproveSettings, diagnosticsAdapter, keyPrompt, mcpConfig, settingsAdapter, setupActions } from './vscode-adapters';
import { buildWebviewHtml } from './webview-html';
import { CurrentWorkspaceFileSystem, CurrentWorkspaceTerminal, commandsSupported, createWorkspaceTools } from './workspace-tools';

export const OPEN_CHAT_COMMAND = 'mittr-coder.openChat';
export const SET_API_KEY_COMMAND = 'mittr-coder.setApiKey';
export const CLEAR_API_KEY_COMMAND = 'mittr-coder.clearApiKey';

const VIEW_TYPE = 'mittrCoder.chat';
const TITLE = PANEL_TITLE;

/** The single Mittr Code editor tab. Opening again reveals it instead of creating another. */
export class ChatPanel {
	private static current: ChatPanel | undefined;

	private readonly disposables: vscode.Disposable[] = [];
	private refreshTimer: ReturnType<typeof setTimeout> | undefined;
	/** How many requests the assistant was last waiting on, to tell when waiting starts. */
	private waitingCount = 0;

	static open(context: vscode.ExtensionContext, keys: KeyStore): void {
		if (ChatPanel.current) {
			ChatPanel.current.panel.reveal();
			return;
		}
		const webviewRoot = vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview');
		const panel = vscode.window.createWebviewPanel(
			VIEW_TYPE,
			TITLE,
			{ viewColumn: vscode.ViewColumn.Beside, preserveFocus: false },
			{ enableScripts: true, localResourceRoots: [webviewRoot] }
		);
		ChatPanel.current = new ChatPanel(panel, context, keys, webviewRoot);
	}

	/** Re-reads state (key status, settings) for the open tab, if any. */
	static refresh(): void {
		void ChatPanel.current?.controller.refresh();
	}

	private readonly controller: ChatController;

	private constructor(
		private readonly panel: vscode.WebviewPanel,
		context: vscode.ExtensionContext,
		keys: KeyStore,
		webviewRoot: vscode.Uri
	) {
		const editor = new EditorTracker();
		this.disposables.push(editor);
		const post = (message: HostToWebview) => {
			void Promise.resolve(this.panel.webview.postMessage(message)).catch(() => undefined);
		};
		const workspaceRoot = () => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
		const files = new CurrentWorkspaceFileSystem(
			workspaceRoot,
			(root) => new EditorBuffers(root)
		);
		const checkpoints = new CheckpointStore(() => `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
		const recorded = checkpoints.wrap(files);
		this.controller = new ChatController({
			panel: { post, waiting: (count: number) => this.onWaiting(count) },
			keys,
			settings: settingsAdapter(),
			autoApprove: { settings: autoApproveSettings, trusted: () => vscode.workspace.isTrusted },
			// Conversations are saved in the editor's own storage for this workspace, never in the folder itself, and only
			// where that storage is a real folder on disk.
			history: historyDeps(context, workspaceRoot),
			editor,
			setup: setupActions(async (provider?: ProviderId) => {
				await runSetKeyFlow(keys, keyPrompt, provider);
			}),
			tools: createWorkspaceTools(files, diagnosticsAdapter(workspaceRoot)),
			mentions: { files: new WorkspaceFileLister(workspaceRoot), fs: files },
			changeTools: [...createEditTools(recorded), ...(commandsSupported() ? [createCommandTool(new CurrentWorkspaceTerminal(workspaceRoot))] : [])],
			checkpoints: { store: checkpoints, files },
			mcp: new McpHost({
				config: mcpConfig,
				trusted: () => vscode.workspace.isTrusted,
				workspaceFolder: workspaceRoot,
				env: process.env,
				platformSupported: commandsSupported(),
			}),
			workspaceFolder: workspaceRoot,
			systemPrompt: systemPromptFor,
		});

		panel.webview.html = buildWebviewHtml({
			cspSource: panel.webview.cspSource,
			scriptUri: panel.webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'index.js')).toString(),
			styleUri: panel.webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'index.css')).toString(),
		});

		this.disposables.push(
			panel.webview.onDidReceiveMessage((raw: unknown) => void this.controller.handle(raw)),
			panel.onDidChangeViewState(() => {
				if (panel.visible) {
					this.scheduleRefresh();
				}
			}),
			vscode.window.onDidChangeActiveTextEditor(() => this.scheduleRefresh()),
			vscode.window.onDidChangeTextEditorSelection(() => this.scheduleRefresh()),
			context.secrets.onDidChange(() => this.scheduleRefresh()),
			vscode.workspace.onDidGrantWorkspaceTrust(() => this.scheduleRefresh()),
			vscode.workspace.onDidChangeConfiguration((e) => {
				if (e.affectsConfiguration('mittrCoder')) {
					this.scheduleRefresh();
				}
			}),
			panel.onDidDispose(() => this.dispose())
		);
	}

	/** The assistant is waiting for the user (or no longer is): show it in the tab title and, if needed, a notification. */
	private onWaiting(count: number): void {
		const previous = this.waitingCount;
		this.waitingCount = count;
		this.panel.title = waitingTitle(count);
		if (shouldNotify(previous, count, this.panel.active)) {
			void Promise.resolve(vscode.window.showInformationMessage(WAITING_MESSAGE, 'Show')).then((choice) => {
				if (choice === 'Show') {
					this.panel.reveal();
				}
			});
		}
	}

	private scheduleRefresh(): void {
		if (this.refreshTimer) {
			clearTimeout(this.refreshTimer);
		}
		this.refreshTimer = setTimeout(() => void this.controller.refresh(), 150);
	}

	private dispose(): void {
		if (this.refreshTimer) {
			clearTimeout(this.refreshTimer);
		}
		this.controller.dispose();
		for (const d of this.disposables) {
			d.dispose();
		}
		ChatPanel.current = undefined;
	}
}

/**
 * Where conversations are saved, and when. A store exists only when the editor has a file storage folder for this
 * workspace; saving also needs the setting on, a folder open, and a trusted workspace, each asked when it matters.
 */
function historyDeps(context: vscode.ExtensionContext, workspaceRoot: () => string | undefined): NonNullable<ConstructorParameters<typeof ChatController>[0]['history']> | undefined {
	const storage = context.storageUri;
	if (!storage || storage.scheme !== 'file') {
		return undefined;
	}
	return {
		store: new ConversationStore(new NodeFiles(path.join(storage.fsPath, 'conversations'))),
		enabled: () => vscode.workspace.getConfiguration('mittrCoder').get<boolean>('history.enabled') !== false,
		trusted: () => vscode.workspace.isTrusted && workspaceRoot() !== undefined,
	};
}
