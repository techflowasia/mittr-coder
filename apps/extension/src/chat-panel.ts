import * as vscode from 'vscode';
import type { HostToWebview, ProviderId } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from './agent-config';
import { ChatController } from './controller';
import { KeyStore, runSetKeyFlow } from './keys';
import { EditorBuffers, EditorTracker, keyPrompt, settingsAdapter, setupActions } from './vscode-adapters';
import { buildWebviewHtml } from './webview-html';
import { CurrentWorkspaceFileSystem, createWorkspaceTools } from './workspace-tools';

export const OPEN_CHAT_COMMAND = 'mittr-coder.openChat';
export const SET_API_KEY_COMMAND = 'mittr-coder.setApiKey';
export const CLEAR_API_KEY_COMMAND = 'mittr-coder.clearApiKey';

const VIEW_TYPE = 'mittrCoder.chat';
const TITLE = 'Mittr Code';

/** The single Mittr Code editor tab. Opening again reveals it instead of creating another. */
export class ChatPanel {
	private static current: ChatPanel | undefined;

	private readonly disposables: vscode.Disposable[] = [];
	private refreshTimer: ReturnType<typeof setTimeout> | undefined;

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
		const files = new CurrentWorkspaceFileSystem(
			() => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath,
			(root) => new EditorBuffers(root)
		);
		this.controller = new ChatController({
			panel: { post },
			keys,
			settings: settingsAdapter(),
			editor,
			setup: setupActions(async (provider?: ProviderId) => {
				await runSetKeyFlow(keys, keyPrompt, provider);
			}),
			tools: createWorkspaceTools(files),
			systemPrompt: TOOL_SYSTEM_PROMPT,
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
			vscode.workspace.onDidChangeConfiguration((e) => {
				if (e.affectsConfiguration('mittrCoder')) {
					this.scheduleRefresh();
				}
			}),
			panel.onDidDispose(() => this.dispose())
		);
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
