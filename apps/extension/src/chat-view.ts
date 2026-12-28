import * as path from 'path';
import * as vscode from 'vscode';
import { createCommandTool, createEditTools } from '@mittr/core';
import type { HostToWebview, KeyProviderId } from '@mittr/protocol';
import { WAITING_MESSAGE, shouldNotify, waitingBadge } from './attention';
import { ForwardingPort, type ViewTarget } from './forwarding-port';
import {
	ChatController,
	CheckpointStore,
	ConversationStore,
	CurrentWorkspaceFileSystem,
	CurrentWorkspaceTerminal,
	KeyStore,
	MITTR_SESSION_SECRET,
	McpHost,
	QUICK_ACTIONS,
	NodeFiles,
	NodeApprovalRecoveryStore,
	StdioMcpTransport,
	commandsSupported,
	createWorkspaceTools,
	runSetKeyFlow,
	systemPromptFor,
	type QuickActionId,
} from '@mittr/host';
import { EditorBuffers, EditorTracker, WorkspaceFileLister, autoApproveSettings, confirmDialog, diagnosticsAdapter, editorSnapshot, keyPrompt, mcpConfig, onSecretChanged, settingsAdapter, settingsStore, setupActions, suggestionPreference } from './vscode-adapters';
import { buildWebviewHtml } from './webview-html';
import { log as mittrOutputLog, type MittrWiring } from './mittr-auth';

/** Only fixed suggestion diagnostics are safe to forward to the editor output channel. */
export function suggestionLog(message: string, write: (text: string) => void = mittrOutputLog): void {
	if (message === 'Suggested next prompts request started.' || message === 'Suggested next prompts were unavailable.') {
		write(message);
	}
}

export const OPEN_CHAT_COMMAND = 'mittr-coder.openChat';
export const SET_API_KEY_COMMAND = 'mittr-coder.setApiKey';
export const CLEAR_API_KEY_COMMAND = 'mittr-coder.clearApiKey';
export const EXPLAIN_SELECTION_COMMAND = 'mittr-coder.explainSelection';
export const FIX_SELECTION_COMMAND = 'mittr-coder.fixSelection';

export const VIEW_ID = 'mittrCoder.chat';

/** What a test may ask of the running chat view; nothing here can change anything. */
export interface ChatViewState {
	/** How many chats (controllers) were created in this window: it must stay at one. */
	controllersCreated(): number;
	/** Whether VS Code has asked for the view's page at least once. */
	resolved(): boolean;
	/** The attached page has run its JavaScript and announced `ready`. */
	ready(): boolean;
	/** The attached view is shown now. */
	visible(): boolean;
}

/**
 * The Mittr Code chat as a sidebar view. One controller is made the first time the view is shown and lives until the
 * window ends; the view only shows it. VS Code may hide, move or recreate the view without ending the conversation.
 */
export class ChatViewProvider implements vscode.WebviewViewProvider, vscode.Disposable {
	private readonly disposables: vscode.Disposable[] = [];
	private readonly port = new ForwardingPort((count) => this.onWaiting(count));
	private controller: ChatController | undefined;
	private view: vscode.WebviewView | undefined;
	private refreshTimer: ReturnType<typeof setTimeout> | undefined;
	/** How many requests the assistant was last waiting on, to tell when waiting starts. */
	private waitingCount = 0;
	private created = 0;
	private wasResolved = false;
	private pageReady = false;
	private sessionIdentity: string | null | undefined;
	private sessionChangeGeneration = 0;

	constructor(
		private readonly context: vscode.ExtensionContext,
		private readonly keys: KeyStore,
		private readonly mittr?: MittrWiring
	) {
		// Establish the existing session before its first token rotation, without racing
		// a secret-change event that arrives while storage is being read.
		if (mittr) {
			const generation = this.sessionChangeGeneration;
			void mittr.session.cacheIdentity().then((identity) => {
				if (generation === this.sessionChangeGeneration) {
					this.sessionIdentity = identity;
				}
			}).catch(() => undefined);
		}
	}

	/** Starts the Mittr sign-in in the browser. */
	get hasController(): boolean {
		return this.controller !== undefined;
	}

	async signIn(): Promise<void> {
		await this.ensureController().handle({ type: 'sign_in' });
	}

	/**
	 * Makes the controller and waits for it to finish restoring an interrupted approval, so the first state the page
	 * receives already holds it. It does not reveal the chat: the reveal on every activation covers that. No model turn
	 * is resumed and no tool runs.
	 */
	async restorePendingApproval(): Promise<void> {
		await this.ensureController().hasRecoveredApproval();
	}

	async signOut(): Promise<void> {
		await this.ensureController().handle({ type: 'sign_out' });
	}

	/** The browser came back with a code. Shows the chat so the person sees the result. */
	async completeSignIn(code: string | undefined): Promise<void> {
		const outcome = await this.ensureController().completeSignIn(code);
		if (outcome.kind !== 'ignored') {
			await this.focus();
		}
	}

	/**
	 * The stored session changed, perhaps in another window. Invalidate the previous account's catalog before
	 * checking the new session, then load its models if signed in and refresh the tab.
	 */
	async sessionChanged(): Promise<void> {
		const mittr = this.mittr;
		if (mittr) {
			const generation = ++this.sessionChangeGeneration;
			const identity = await mittr.session.cacheIdentity();
			if (generation !== this.sessionChangeGeneration) {
				return;
			}
			if (identity === undefined || identity === null || identity !== this.sessionIdentity) {
				this.sessionIdentity = identity;
				// Re-read session state through the host without sending identity or token material.
				if (this.controller) {
					await this.controller.handle({ type: 'mittr_session_changed' });
				}
			}
		}
		this.scheduleRefresh();
	}

	state(): ChatViewState {
		return { controllersCreated: () => this.created, resolved: () => this.wasResolved, ready: () => this.pageReady, visible: () => this.view?.visible === true };
	}

	/** Reveals the existing view where the editor keeps it, and puts the focus in the chat. */
	async focus(): Promise<void> {
		await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
		// A page that loads later focuses its pending card when its first snapshot arrives. A page that is already
		// loaded (the view is retained while hidden) needs this UI-only cue once the editor has focused it.
		if (this.pageReady) {
			this.port.post({ type: 'focus_chat' });
		}
	}

	/**
	 * An editor quick action on `editor`, the editor the command was run in. Captures its selection now (and, for Fix,
	 * the problems the editor reports for that file), shows the chat, and lets the controller fill the message box and
	 * pin what was captured. Nothing is sent. When the chat cannot take it, says why in the editor.
	 */
	async quickAction(action: QuickActionId, editor: vscode.TextEditor | undefined): Promise<void> {
		const snapshot = !editor || editor.document.isClosed ? undefined : editorSnapshot(editor);
		const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
		const problems =
			QUICK_ACTIONS[action].problems && snapshot?.relativePath !== undefined
				? await diagnosticsAdapter(() => workspaceRoot).get({ path: snapshot.relativePath }).catch(() => [])
				: undefined;
		const controller = this.ensureController();
		// The fill is asked for (and kept for a page that loads later) before the chat is shown, so it is not missed.
		const started = await controller.startQuickAction({ action, snapshot, ...(problems ? { problems } : {}) });
		if (!started.ok) {
			// An excluded file or a busy chat: nothing changed, so the chat is not opened.
			void vscode.window.showWarningMessage(started.reason);
			return;
		}
		await this.focus();
		const result = await started.outcome;
		if (!result.ok) {
			void vscode.window.showWarningMessage(result.reason);
		}
	}

	/** Re-reads state (key status, settings) for the chat, if it exists. */
	refresh(): void {
		void this.controller?.refresh();
	}

	resolveWebviewView(view: vscode.WebviewView): void {
		this.wasResolved = true;
		this.pageReady = false;
		const webviewRoot = vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview');
		const webview = view.webview;
		webview.options = { enableScripts: true, localResourceRoots: [webviewRoot] };
		webview.html = buildWebviewHtml({
			cspSource: webview.cspSource,
			scriptUri: webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'index.js')).toString(),
			styleUri: webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'index.css')).toString(),
		});
		const controller = this.ensureController();
		const target: ViewTarget = { post: (message: HostToWebview) => void Promise.resolve(webview.postMessage(message)).catch(() => undefined) };
		this.view = view;
		this.port.attach(target);
		view.badge = waitingBadge(this.waitingCount);
		const listeners = [
			webview.onDidReceiveMessage((raw: unknown) => {
				// Only the attached view counts: a late message from a replaced page must not mark the new one ready.
				if (typeof raw === 'object' && raw !== null && (raw as { type?: unknown }).type === 'ready' && this.view === view) {
					this.pageReady = true;
				}
				void controller.handle(raw);
			}),
			view.onDidChangeVisibility(() => {
				if (view.visible) {
					this.scheduleRefresh();
				}
			}),
			view.onDidDispose(() => {
				this.port.detach(target);
				if (this.view === view) {
					this.view = undefined;
					this.pageReady = false;
				}
				listeners.forEach((l) => l.dispose());
			}),
		];
	}

	/** The one controller, made on first use. */
	private ensureController(): ChatController {
		if (this.controller) {
			return this.controller;
		}
		const context = this.context;
		const keys = this.keys;
		const editor = new EditorTracker();
		this.disposables.push(editor);
		const workspaceRoot = () => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
		const files = new CurrentWorkspaceFileSystem(workspaceRoot, (root) => new EditorBuffers(root));
		const checkpoints = new CheckpointStore(() => `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
		const recorded = checkpoints.wrap(files);
		this.created += 1;
		this.controller = new ChatController({
			panel: this.port,
			keys,
			...(this.mittr ? { mittr: this.mittr } : {}),
			settings: settingsAdapter(),
			suggestions: { enabled: () => suggestionPreference() },
			log: { info: suggestionLog },
			autoApprove: { settings: autoApproveSettings, trusted: () => vscode.workspace.isTrusted },
			// The Settings page: it writes only the user's own settings, and the host asks through its own dialog.
			settingsPage: { store: settingsStore(), confirm: confirmDialog },
			// Conversations are saved in the editor's own storage for this workspace, never in the folder itself, and only
			// where that storage is a real folder on disk.
			history: historyDeps(context, workspaceRoot),
			...(context.storageUri?.scheme === 'file' ? { approvalRecovery: {
				store: new NodeApprovalRecoveryStore(path.join(context.storageUri.fsPath, 'pending-approvals')),
				files: recorded,
				workspace: workspaceRoot,
			} } : {}),
			editor,
			setup: setupActions(async (provider?: KeyProviderId) => {
				await runSetKeyFlow(keys, keyPrompt, provider);
			}),
			tools: createWorkspaceTools(files, diagnosticsAdapter(workspaceRoot)),
			mentions: { files: new WorkspaceFileLister(workspaceRoot), fs: files },
			// Skills are read through the same file system as the read tools, and only while the workspace is trusted.
			skills: { fs: files, trusted: () => vscode.workspace.isTrusted },
			changeTools: [...createEditTools(recorded), ...(commandsSupported() ? [createCommandTool(new CurrentWorkspaceTerminal(workspaceRoot))] : [])],
			checkpoints: { store: checkpoints, files },
			mcp: new McpHost({
				config: mcpConfig,
				trusted: () => vscode.workspace.isTrusted,
				workspaceFolder: workspaceRoot,
				env: process.env,
				platformSupported: commandsSupported(),
				makeTransport: (server, cwd, env) => new StdioMcpTransport({ command: server.command, args: server.args, cwd, env }),
			}),
			workspaceFolder: workspaceRoot,
			systemPrompt: systemPromptFor,
		});
		if (this.mittr) {
			this.mittr.controller = this.controller;
		}
		this.disposables.push(
			vscode.window.onDidChangeActiveTextEditor(() => this.scheduleRefresh()),
			vscode.window.onDidChangeTextEditorSelection(() => this.scheduleRefresh()),
			vscode.workspace.onDidGrantWorkspaceTrust(() => this.scheduleRefresh()),
			vscode.workspace.onDidChangeConfiguration((e) => {
				if (e.affectsConfiguration('mittrCoder')) {
					this.scheduleRefresh();
				}
			})
		);
		return this.controller;
	}

	/** The assistant is waiting for the user (or no longer is): show it on the icon and, if needed, in a notification. */
	private onWaiting(count: number): void {
		const previous = this.waitingCount;
		this.waitingCount = count;
		if (this.view) {
			this.view.badge = waitingBadge(count);
		}
		if (shouldNotify(previous, count, this.view?.visible ?? false)) {
			void Promise.resolve(vscode.window.showInformationMessage(WAITING_MESSAGE, 'Show')).then((choice) => {
				if (choice === 'Show') {
					void this.focus();
				}
			});
		}
	}

	private scheduleRefresh(): void {
		if (this.refreshTimer) {
			clearTimeout(this.refreshTimer);
		}
		this.refreshTimer = setTimeout(() => void this.controller?.refresh(), 150);
	}

	dispose(): void {
		if (this.refreshTimer) {
			clearTimeout(this.refreshTimer);
		}
		this.controller?.dispose();
		this.controller = undefined;
		for (const d of this.disposables) {
			d.dispose();
		}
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
		// The chat view continues the latest conversation after a reload or a sign-in.
		restoreLatest: true,
	};
}
