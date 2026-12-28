import { ChatSession, ProviderError, createAskUserTool, normalizeMaxSteps, createDelegateTool, defaultIdGenerator, isSecretFileName, type ApprovalPort, type DiagnosticItem, type EventSink, type FileSystemPort, type IdGenerator, type LLMChunk, type LLMProvider, type Tool, type ToolRegistry } from '@mittr/core';
import type { MittrCatalog } from './mittr-catalog';
import { CUT_OFF_NOTICE, EDITOR_ONLY_NOTICE, NO_MODELS_NOTICE, describeGatewayFailure } from './mittr-messages';
import type { MittrSession, SignInOutcome } from './mittr-session';
import type { MittrEnvironment } from './mittr-environment';
import { ConversationStore, prepareForSave, type StoredConversation } from './history-store';
import { MAX_MENTIONS, attachMentions, checkMention, rankPaths } from './mentions';
import { attachSkill, composeSkill, listSkills } from './skills';
import { createLoadSkillTool } from './skills-tool';
import { suggest, suggestionRequest } from './suggest';
import { QUICK_ACTIONS, pinContext, type PinnedContext, type QuickActionId } from './quick-actions';
import { AUTO_APPROVE_MESSAGE_LIMIT, AUTO_APPROVE_OFF, AutoApprovePolicy, AutoApprovingPort, type AutoApproveSettings } from './auto-approve';
import {
	applyToolEvent,
	isModeId,
	isProviderId,
	type ModeId,
	parseWebviewMessage,
	usesApiKey,
	type AgentEvent,
	type ContextChip,
	type HistoryMessage,
	type PanelState,
	type ProviderId,
	type SetupIssue,
	type TranscriptItem,
	type WebviewToHost,
} from '@mittr/protocol';
import {
	buildAttachments,
	buildChips,
	composeMessage,
	offerContext,
	toSentAttachments,
	type Attachment,
	type Toggles,
} from './context';
import { DEFAULT_CONTEXT_WINDOW, MIN_CONTEXT_WINDOW, resolveContextWindow, resolveMaxSteps } from './agent-config';
import { checkSetting, confirmationFor, lockedWhileRunning, needsConfirmation } from './settings-rules';
import { isSimpleCommand } from './auto-approve';
import { parseMittrEnvironment } from './mittr-environment';
import { filterTools, subAgentPromptFor } from './modes';
import { CheckpointStore, describeUndo, undoNote, type CheckpointFiles } from './checkpoints';
import { describeCondense } from './condense-notice';
import { KeyStore, redactKey } from './keys';
import { PendingInteractions } from './pending';
import { captureRecovery, reviewRecovery, type ApprovalRecoveryDeps, type RecoveryEntry } from './approval-recovery';
import type { ApprovalRequest, SettingKey, SettingValue, SettingsValues, SettingsView, ToolCall } from '@mittr/protocol';
import type { ConfirmPort, EditorPort, EditorSnapshot, FileListPort, LogPort, PanelPort, SetupActionsPort, SettingsPort, SettingsStorePort } from './ports';
import { resolveProvider, type ProviderFactoryDeps, type ResolvedProvider } from './provider-factory';

export interface ControllerDeps {
	/** Only the editor offers suggestions. Read the user's own setting on every use; `undefined` means unset. */
	suggestions?: { enabled(): boolean | undefined };
	panel: PanelPort;
	keys: KeyStore;
	settings: SettingsPort;
	editor: EditorPort;
	setup: SetupActionsPort;
	log?: LogPort;
	newId?: IdGenerator;
	/** Replaceable in tests so a fake provider can be used. */
	resolveProvider?: (provider: ProviderId, model: string, deps: ProviderFactoryDeps) => Promise<ResolvedProvider>;
	providerDeps?: Pick<ProviderFactoryDeps, 'fetch' | 'env'>;
	/**
	 * Signing in to Mittr: the session, the model catalog, and the chosen environment. Only the editor gives this. Without
	 * it the `mittr` provider reports "not signed in" and the sign-in messages do nothing.
	 */
	mittr?: { session: MittrSession; catalog: MittrCatalog; environment: () => MittrEnvironment };
	/** Tools the assistant may use. Without them every turn is a plain text reply. */
	tools?: ToolRegistry;
	/**
	 * Tools that change the workspace. Every call needs the user's approval, and this controller is the host that
	 * asks, so they are offered only together with `tools`; a host without them offers no way to change anything.
	 */
	changeTools?: Tool[];
	/**
	 * The user's own auto-approve settings and whether the workspace is trusted. Without them nothing is ever
	 * approved in advance. Both are read on every request, so a change takes effect at once.
	 */
	autoApprove?: { settings: () => AutoApproveSettings; trusted: () => boolean };
	/**
	 * Saving conversations. Nothing is saved or listed unless a store exists, the setting is on, and the workspace is
	 * trusted; each is asked at the moment it matters, so a change takes effect at once. `restoreLatest` opens the newest
	 * saved conversation when the controller starts and after a sign-in; a host turns it on only where a chat is
	 * expected to continue (the editor's chat view), so a command-line run starts fresh.
	 */
	history?: { store: ConversationStore; enabled: () => boolean; trusted: () => boolean; restoreLatest?: boolean };
	approvalRecovery?: ApprovalRecoveryDeps;
	/**
	 * Files the user can mention with @. `files` lists the workspace for the picker; `fs` is the same file system the
	 * read tools use, so a mentioned file is read the way a tool would read it. Without it nothing can be mentioned.
	 */
	mentions?: { files: FileListPort; fs: FileSystemPort };
	/**
	 * Skills the user can choose with /. `fs` is the same file system the read tools use, so a skill is read the way a
	 * tool would read a file. `trusted` is asked every time: in a workspace that is not trusted nothing is listed or
	 * attached. Without this dep no skill is offered.
	 */
	skills?: { fs: FileSystemPort; trusted: () => boolean };
	/**
	 * What the assistant changed, kept so the newest reply can be undone. `files` is the file system undo writes
	 * through (the same one the tools use); the tools must be given `store.wrap(files)` so their writes are noted.
	 */
	checkpoints?: { store: CheckpointStore; files: CheckpointFiles };
	/**
	 * The user's MCP servers. `prepare` is asked at the start of a Code turn and gives the tools of the servers that
	 * are running and what the user should be told; nothing is started for any other mode.
	 */
	mcp?: { prepare(): Promise<{ tools: Tool[]; notices: string[] }>; dispose(): Promise<void> };
	/**
	 * The Settings page. `store` reads and writes the user's own settings; `confirm` is the dialog the host shows before a
	 * change that widens what the assistant may do. Without this dep no page is offered and the messages do nothing.
	 */
	settingsPage?: { store: SettingsStorePort; confirm: ConfirmPort };
	/** The clock, replaceable in tests. */
	now?: () => number;
	/** The folder commands run in, shown on the approval card. The host knows it; the assistant does not. */
	workspaceFolder?: () => string | undefined;
	/** System prompt for turns, supplied by the host because the core adds none of its own. A function gets the mode of the turn. */
	systemPrompt?: string | ((mode: ModeId, options?: { mcp?: boolean; diagnostics?: boolean; skills?: readonly string[] }) => string);
}

const MAX_RECENT_MODELS = 10;

/**
 * Owns one conversation for the Mittr Code tab: history, the running turn, and what the UI shows.
 * The UI is a view: it sends commands and renders what this class posts. No `vscode` import here.
 */
export class ChatController {
	private suggestions: string[] = [];
	private suggestionAbort: AbortController | undefined;
	private suggestionGeneration = 0;
	private history: HistoryMessage[] = [];
	private transcript: TranscriptItem[] = [];
	private running = false;
	private abort: AbortController | undefined;
	private disposed = false;
	private provider: ProviderId;
	private model: string;
	/** The shared configured model has not yet been checked against the Mittr catalog. */
	private configuredMittrModel = false;
	private mittrSessionGeneration = 0;
	private recentModels: string[] = [];
	private toggles: Toggles = { fileEnabled: true, selectionEnabled: true };
	private setupIssue: SetupIssue | undefined;
	/** The step limit of the turn in progress, for the notice when it is reached. */
	private turnMaxSteps = 0;
	/** The host the provider for the turn in progress sends data to, shown when the user is asked about a file. */
	private turnEndpoint: string | undefined;
	private readonly newId: IdGenerator;
	/** Requests the assistant is waiting on. The only way to answer one is a validated response from the UI. */
	private readonly interactions: PendingInteractions;
	/** Decides whether the user's own settings approve a request in advance. */
	private readonly policy: AutoApprovePolicy;
	/** What the loop asks: answers for the requests the policy approves, the queue of cards for the rest. */
	private readonly approvalPort: ApprovalPort;
	/** The saved conversation this one is: set at its first save or when one is opened. */
	private conversationId: string | undefined;
	private createdAt = 0;
	/** Kept from the first message so a trimmed copy is still titled by it. */
	private title: string | undefined;
	/** Tool calls that read a secret-looking file: their results are never saved. */
	private secretCalls = new Set<string>();
	/** Something changed since the last save or restore, so a save is worth making. */
	private dirty = false;
	/** Files the user chose with @ for the next message (host state, so hiding the tab keeps them). */
	private mentions: string[] = [];
	/** The skill the user chose with / for the next message: only its name (host state, so hiding the tab keeps it). */
	private skill: string | undefined;
	/** Why the last skill was refused or replaced, shown with the context notice. */
	private skillNotice: string | undefined;
	/** What the assistant may do. Set by the user only, and only while no reply runs. */
	private mode: ModeId = 'code';
	/** A command ran in the reply in progress, so the bar can say that undo does not reverse it. */
	private commandRan = false;
	/** A tool of an MCP server ran in the reply in progress: undo does not reverse that either. */
	private mcpRan = false;
	/** The names of the MCP tools offered for the turn in progress. */
	private mcpNames = new Set<string>();
	/** What the user's undo did, to tell the assistant once with the next message. */
	private undoNote: string | undefined;
	/** Why the last mention was refused, shown with the context notice. */
	private mentionNotice: string | undefined;
	/** What an editor quick action captured, sent with the next message instead of the live file and selection. */
	private pinned: PinnedContext | undefined;
	/** The quick action waiting for the page to confirm that it filled the message box. Only one at a time. */
	private pendingFill: { id: number; action: QuickActionId; pinned: PinnedContext; settle: (outcome: QuickActionOutcome) => void } | undefined;
	private fillSeq = 0;
	/** A message is being started (the provider and mentions are being resolved): a second send is ignored. It ends when `running` begins. */
	private starting = false;
	/** Counts calls to `send`, so a late call cannot clear the guard of a newer one. */
	private sendGeneration = 0;
	/** Settles when the turn in progress has ended, whatever ended it. */
	private turn: Promise<void> | undefined;
	/** The list of saved conversations is open; `historyError` is why the last open or delete failed. */
	private historyOpen = false;
	private historyError: string | undefined;
	/** The Settings page is open (host state, so hiding the tab keeps it). */
	private settingsOpen = false;
	private settingsRefused: SettingsView['refused'];
	private settingsSaved: SettingsView['saved'];
	private settingsSeq = 0;
	/** A confirmation dialog is open: any other change from the page is dropped until it is answered. */
	private confirming = false;
	/** The last provider error of the turn in progress, kept with its code (the loop passes on only its text). */
	private turnFailure: ProviderError | undefined;
	/** Shared startup recovery promise; resolves before the first webview snapshot. */
	private readonly initialization: Promise<void>;
	/** Invalidates an in-flight automatic restore when an explicit user navigation takes over. */
	private conversationGeneration = 0;
	private readonly recoveryCalls = new Map<string, ToolCall>();
	private explicitRecoveryCancel = false;

	constructor(private readonly deps: ControllerDeps) {
		this.newId = deps.newId ?? defaultIdGenerator;
		this.interactions = new PendingInteractions({
			newId: this.newId,
			destination: () => ({ provider: this.provider, ...(this.turnEndpoint ? { host: this.turnEndpoint } : {}) }),
			folder: () => this.deps.workspaceFolder?.(),
			onChange: () => this.onPendingChange(),
		});
		this.policy = new AutoApprovePolicy({
			settings: deps.autoApprove?.settings ?? (() => AUTO_APPROVE_OFF),
			trusted: deps.autoApprove?.trusted ?? (() => false),
		});
		const auto = new AutoApprovingPort({ request: (request, signal) => this.requestWithRecovery(request, signal, () => this.interactions.request(request, signal)) }, this.policy, (request) => this.onAutoApproved(request));
		this.approvalPort = {
			request: (request, signal) => {
				const answer = auto.request(request, signal);
				if (this.policy.takeCapNotice()) {
					this.transcript.push({
						kind: 'notice',
						id: this.newId(),
						text: `Auto-approve paused for this message after ${AUTO_APPROVE_MESSAGE_LIMIT} automatic approvals. The next change asks you.`,
					});
					void this.pushState();
				}
				return answer;
			},
		};
		const configured = deps.settings.get('provider');
		this.provider = isProviderId(configured) ? configured : 'anthropic';
		this.model = deps.settings.get('model')?.trim() ?? '';
		this.configuredMittrModel = this.provider === 'mittr' && this.model !== '';
		// A stored Mittr selection cannot be used after sign-out. Start with no provider/model
		// selection until the account is signed in and its catalog can be reconciled.
		// A Mittr alias comes from the account's own list, so it is not a name to suggest for other providers.
		if (this.model && this.provider !== 'mittr') {
			this.recentModels.push(this.model);
		}
		this.initialization = this.resolveProviderDefault()
			.then(() => this.restoreLatestConversation())
			.then(() => this.restoreApproval());
	}

	/** Handles one raw message from the UI. Anything that is not a valid message is ignored. */
	async handle(raw: unknown): Promise<void> {
		if (this.disposed) {
			return;
		}
		await this.initialization;
		if (this.disposed) {
			return;
		}
		const message = parseWebviewMessage(raw);
		if (!message) {
			return;
		}
		switch (message.type) {
			case 'suggestions_clear':
				this.clearSuggestions();
				await this.pushState();
				return;
			case 'mittr_session_changed':
				await this.refreshMittrSessionState();
				return;
			case 'ready':
				if (this.provider === 'mittr') {
					// A saved provider/model setting can outlive the account session. Do not
					// leave a stale Mittr alias selected after logout or an editor reload.
					if (this.deps.mittr && !(await this.deps.mittr.session.status()).signedIn) {
						this.model = '';
						this.configuredMittrModel = false;
					} else {
						await this.ensureMittrModels();
					}
				}
				await this.pushSnapshot();
				// A quick action that ran before this page loaded (or before it was reloaded) is offered to it now. Only the
				// newest one is kept, and the page applies an id at most once.
				if (this.pendingFill && !this.disposed) {
					this.deps.panel.post({ type: 'fill_draft', id: this.pendingFill.id, text: this.pendingFillText(this.pendingFill) });
				}
				return;
			case 'send':
				await this.send(message.text);
				return;
			case 'stop':
				this.explicitRecoveryCancel = true;
				this.abort?.abort();
				this.interactions.cancelAll();
				return;
			case 'approval_response':
			case 'question_response':
				if (message.type === 'approval_response' && message.decision === 'reject' && this.interactions.current()?.id === message.id) {
					this.explicitRecoveryCancel = true;
				}
				this.interactions.respond(message);
				return;
			case 'new_chat':
				this.clearSuggestions();
				this.settingsOpen = false;
				this.conversationGeneration++;
				await this.newChat();
				return;
			case 'set_model':
				await this.setModel(message);
				return;
			case 'set_mode':
				await this.setMode(message.mode);
				return;
			case 'set_attachments':
				this.toggles = { fileEnabled: message.fileEnabled, selectionEnabled: message.selectionEnabled };
				await this.pushState();
				return;
			case 'fix_setup':
				await this.fixSetup(message);
				return;
			case 'sign_in':
				await this.startSignIn();
				return;
			case 'sign_out':
				await this.signOut();
				return;
			case 'settings_show':
				this.clearSuggestions();
				if (this.deps.settingsPage) {
					this.settingsOpen = true;
					this.historyOpen = false;
					this.settingsRefused = undefined;
					this.settingsSaved = undefined;
					await this.pushState();
				}
				return;
			case 'settings_hide':
				this.settingsOpen = false;
				this.settingsRefused = undefined;
				await this.pushState();
				return;
			case 'settings_open':
				if (this.deps.settingsPage && this.settingsOpen) {
					await this.deps.settingsPage.store.openSetting(message.target).catch(() => undefined);
				}
				return;
			case 'set_setting':
				await this.setSetting(message.key, message.value);
				return;
			case 'history_show':
				this.clearSuggestions();
				this.settingsOpen = false;
				this.historyOpen = true;
				this.historyError = undefined;
				await this.pushState();
				return;
			case 'history_hide':
				this.historyOpen = false;
				this.historyError = undefined;
				await this.pushState();
				return;
			case 'history_open':
				this.clearSuggestions();
				this.settingsOpen = false;
				this.conversationGeneration++;
				await this.openConversation(message.id);
				return;
			case 'history_delete':
				await this.deleteConversation(message.id);
				return;
			case 'history_delete_all':
				await this.deleteAllConversations();
				return;
			case 'mention_search':
				await this.searchMentions(message.id, message.query);
				return;
			case 'mention_add':
				await this.addMention(message.path);
				return;
			case 'mention_remove':
				this.mentions = this.mentions.filter((p) => p !== message.path);
				this.mentionNotice = undefined;
				await this.pushState();
				return;
			case 'skill_search':
				await this.searchSkills(message.id, message.query);
				return;
			case 'skill_add':
				await this.addSkill(message.name);
				return;
			case 'skill_remove':
				this.skill = undefined;
				this.skillNotice = undefined;
				await this.pushState();
				return;
			case 'undo_changes':
				await this.undoChanges(message.id);
				return;
			case 'draft_fill_result':
				await this.onDraftFillResult(message.id, message.applied);
				return;
			case 'pinned_remove':
				if (this.pinned) {
					this.pinned = message.kind === 'selection' ? undefined : { selection: this.pinned.selection };
					await this.pushState();
				}
				return;
			case 'auto_approve':
				// Pausing only ever makes the tab ask more; resuming returns to what the user's settings say.
				this.policy.paused = message.paused;
				await this.pushState();
				return;
		}
	}

	/** Called when the tab becomes visible again or the editor/selection/key/settings changed. */
	async refresh(): Promise<void> {
		if (!(await this.suggestionsOn())) { this.clearSuggestions(); }
		if (!this.disposed) {
			await this.pushState();
		}
	}

	get isRunning(): boolean {
		return this.running;
	}

	/** Startup may reveal a recovered card without sending ready/sign-in/provider traffic. */
	async hasRecoveredApproval(): Promise<boolean> {
		await this.initialization;
		return !this.disposed && this.running && this.interactions.count() > 0;
	}

	dispose(): void {
		this.pendingFill?.settle({ ok: false, reason: 'The chat is closed.' });
		this.pendingFill = undefined;
		this.clearSuggestions();
		this.disposed = true;
		void this.deps.mcp?.dispose();
		this.clearCheckpoints();
		this.abort?.abort();
		this.interactions.cancelAll();
		// A turn that is still ending saves, then clears, itself; otherwise the conversation is saved now.
		if (!this.running) {
			void this.saveConversation();
			this.history = [];
			this.transcript = [];
		}
	}

	private async requestWithRecovery(request: ApprovalRequest, signal: AbortSignal, fallback: () => Promise<'approve' | 'reject'>): Promise<'approve' | 'reject'> {
		const deps = this.deps.approvalRecovery;
		const call = this.recoveryCalls.get(request.callId);
		if (!deps || !call || !this.savingOn()) { return fallback(); }
		try {
			const record = await captureRecovery(deps, call, request);
			if (!record) { return fallback(); }
			await reviewRecovery(deps, record, signal);
			const entry = { id: await deps.store.save(record), record };
			if (signal.aborted || this.disposed) {
				if (!this.disposed || this.explicitRecoveryCancel) { await deps.store.consume(entry); }
				return 'reject';
			}
			// Only requests that actually need a card reach this durable boundary.
			const decision = await this.interactions.request(request, signal);
			if (this.disposed && !this.explicitRecoveryCancel) { return 'reject'; }
			if (!(await deps.store.consume(entry))) { throw new Error('The approval was already consumed or changed.'); }
			return !this.disposed && this.savingOn() && deps.workspace() === record.workspace && !signal.aborted ? decision : 'reject';
		} catch {
			if (!this.disposed) {
				this.transcript.push({ kind: 'error', id: this.newId(), text: 'Could not safely preserve or consume the file approval. Nothing was approved.' });
			}
			return 'reject';
		}
	}

	private async restoreApproval(): Promise<void> {
		const deps = this.deps.approvalRecovery;
		if (!deps || !this.savingOn() || this.disposed) { return; }
		try {
			const entries = await deps.store.load();
			for (const entry of entries) {
				if (this.disposed || !this.savingOn()) { return; }
				if (entry.record.workspace !== deps.workspace()) { continue; }
				const abort = new AbortController();
				try {
					const reviewed = await reviewRecovery(deps, entry.record, abort.signal);
					if (this.disposed || !this.savingOn() || deps.workspace() !== entry.record.workspace) { return; }
					this.abort = abort;
					this.running = true;
					this.transcript.push({ kind: 'notice', id: this.newId(), text: 'Recovered interrupted file proposal. Review and approve again; the previous model turn will not resume.' });
					this.transcript = this.transcript.filter((i) => i.kind !== 'tool' || i.id !== entry.record.call.id);
					this.transcript.push({ kind: 'tool', id: entry.record.call.id, name: entry.record.call.name, summary: reviewed.prepared.summary, state: 'waiting' });
					const answer = this.interactions.request({ ...reviewed.request, id: this.newId() }, abort.signal);
					this.turn = this.finishRecovery(entry, abort, reviewed.prepared, answer);
					return;
				} catch {
					await deps.store.consume(entry);
					this.transcript.push({ kind: 'notice', id: this.newId(), text: 'An interrupted file proposal is stale or invalid and was not restored. Nothing was executed.' });
				}
			}
		} catch {
			this.transcript.push({ kind: 'error', id: this.newId(), text: 'Could not read interrupted approvals safely. Nothing was executed.' });
		}
	}

	private async finishRecovery(entry: RecoveryEntry, abort: AbortController, prepared: import('@mittr/core').PreparedCall, answer: Promise<'approve' | 'reject'>): Promise<void> {
		try {
			const decision = await answer;
			if (this.disposed && !this.explicitRecoveryCancel) { return; }
			const deps = this.deps.approvalRecovery!;
			if (!(await deps.store.consume(entry))) { throw new Error('Approval already consumed or changed.'); }
			let state: 'done' | 'cancelled' | 'failed' = 'cancelled';
			if (decision === 'approve' && !this.disposed && !abort.signal.aborted && this.savingOn() && deps.workspace() === entry.record.workspace) {
				this.deps.checkpoints?.store.begin();
				const result = await prepared.run({ signal: abort.signal, approved: true });
				this.deps.checkpoints?.store.end(false);
				state = result.ok ? 'done' : 'failed';
				if (!result.ok) { this.transcript.push({ kind: 'notice', id: this.newId(), text: result.text }); }
			}
			this.transcript = this.transcript.map((i) => i.kind === 'tool' && i.id === entry.record.call.id ? { ...i, state } : i);
		} catch {
			this.transcript = this.transcript.map((i) => i.kind === 'tool' && i.id === entry.record.call.id ? { ...i, state: 'failed' } : i);
			this.transcript.push({ kind: 'error', id: this.newId(), text: 'Recovered approval could not be consumed safely. Nothing was executed.' });
		} finally {
			this.running = false;
			this.abort = undefined;
			if (!this.disposed) { await this.pushState(); }
		}
	}

	private async send(rawText: string): Promise<void> {
		if (this.starting) {
			return;
		}
		this.starting = true;
		const generation = ++this.sendGeneration;
		try {
			await this.sendMessage(rawText);
		} finally {
			if (generation === this.sendGeneration) {
				this.starting = false;
			}
		}
	}

	private async sendMessage(rawText: string): Promise<void> {
		const text = rawText.trim();
		if (!text || this.running) {
			return;
		}
		this.clearSuggestions();
		const suggestionGeneration = this.suggestionGeneration;
		this.explicitRecoveryCancel = false;
		const resolved = await (this.deps.resolveProvider ?? resolveProvider)(this.provider, this.model, {
			settings: this.deps.settings,
			keys: this.deps.keys,
			...(this.deps.mittr ? { mittr: { session: this.deps.mittr.session, environment: this.deps.mittr.environment } } : {}),
			...this.deps.providerDeps,
		});
		if (!resolved.ok) {
			if ('issue' in resolved) {
				this.setupIssue = resolved.issue;
			} else {
				this.setupIssue = undefined;
				this.transcript.push({ kind: 'error', id: this.newId(), text: resolved.error });
			}
			await this.pushState();
			return;
		}
		this.setupIssue = undefined;
		this.turnEndpoint = resolved.provider.endpoint;
		this.turnFailure = undefined;
		this.policy.startMessage();
		this.historyOpen = false;
		this.settingsOpen = false;
		this.historyError = undefined;

		// A quick action's captured selection (and problems) replaces the live file and selection, and is used once.
		const pinned = this.pinned;
		this.pinned = undefined;
		const context = pinned
			? [pinned.selection, ...(pinned.problems ? [pinned.problems] : [])].map(({ count: _count, ...a }: Attachment & { count?: number }) => a)
			: buildAttachments(offerContext(this.deps.editor.current()), this.toggles);
		// The files the user chose are read here, on the host, through the same file system as the tools; each one is
		// checked again, and one that cannot be attached is reported, not sent.
		const mentioned = this.deps.mentions && this.mentions.length > 0 ? await attachMentions(this.mentions, this.deps.mentions.fs, context) : { attachments: [], notices: [] as string[] };
		this.mentions = [];
		this.mentionNotice = undefined;
		const attachments = [...context, ...mentioned.attachments];
		// The skill the user chose is read here too, after the name and the trust are checked again. It has its own size
		// limit and goes after everything else, so a large file does not cut it and it does not use up the context room.
		const chosenSkill = this.skill;
		this.skill = undefined;
		this.skillNotice = undefined;
		let skillNotices: string[] = [];
		let skillAttachment: Attachment | undefined;
		if (chosenSkill !== undefined && this.deps.skills) {
			if (!this.deps.skills.trusted()) {
				skillNotices = ['Skills need a trusted workspace, so the skill was not attached.'];
			} else {
				const read = await attachSkill(chosenSkill, this.deps.skills.fs);
				skillAttachment = read.attachment;
				skillNotices = read.notice ? [read.notice] : [];
			}
		}
		// What an undo did is told to the assistant once, in the host's own words.
		const note = this.undoNote;
		this.undoNote = undefined;
		const body = note ? `${composeMessage(text, attachments)}\n\n<editor_note>\n${note}\n</editor_note>` : composeMessage(text, attachments);
		const composed = composeSkill(body, skillAttachment);
		const shown = skillAttachment ? [...attachments, skillAttachment] : attachments;
		const userItem: TranscriptItem = {
			kind: 'message',
			message: { id: this.newId(), role: 'user', content: text },
			attachments: shown.length ? toSentAttachments(shown) : undefined,
		};
		this.transcript.push(userItem);
		for (const notice of [...mentioned.notices, ...skillNotices]) {
			this.transcript.push({ kind: 'notice', id: this.newId(), text: notice });
		}
		// From here `running` is the guard, so the panel's idle state (when `running` ends) means input is accepted.
		this.starting = false;
		this.running = true;
		this.dirty = true;
		let endTurn!: () => void;
		this.turn = new Promise<void>((resolve) => (endTurn = resolve));
		const abort = new AbortController();
		this.abort = abort;
		await this.pushState();

		const apiKey = resolved.apiKey;
		const turnMode = this.mode;
		let completed = false;
		let reply = '';
		let secretRead = false;
		const turnModel = this.model;
		const turnEvents = { emit: (event: AgentEvent) => {
			// Delegates forward only tool events; message/done events here belong to the main session.
			if (event.type === 'done') { completed = event.reason === 'completed' && !event.truncated; }
			if (event.type === 'message_done') { reply = event.message.content; }
			if (event.type === 'tool_call' && event.call.name === 'read_file' && isSecretFileName(String((event.call.input as { path?: unknown })?.path ?? ''))) { secretRead = true; }
			this.onEvent(event, apiKey);
		} };
		this.commandRan = false;
		this.mcpRan = false;
		this.deps.checkpoints?.store.begin();
		// Servers are started only for a Code turn, and what the user should know about them is said first.
		let mcpTools: Tool[] = [];
		if (turnMode === 'code' && this.deps.mcp) {
			try {
				const prepared = await this.deps.mcp.prepare();
				mcpTools = prepared.tools;
				for (const text of prepared.notices) {
					this.transcript.push({ kind: 'notice', id: this.newId(), text });
				}
			} catch (error) {
				this.deps.log?.info(`MCP servers could not be prepared: ${error instanceof Error ? error.message : String(error)}`);
			}
		}
		this.mcpNames = new Set(mcpTools.map((t) => t.name));
		// The tool exists only in a trusted workspace with at least one skill. One listing builds both the tool and the
		// prompt text, so they cannot disagree. A sub-agent never gets it (it is added after the sub-agent's own tools).
		let skillNames: string[] = [];
		const skillsDep = this.deps.skills;
		if (skillsDep && this.deps.tools && skillsDep.trusted()) {
			try {
				skillNames = (await listSkills(skillsDep.fs)).map((s) => s.name);
			} catch {
				skillNames = [];
			}
		}
		this.turnMaxSteps = resolveMaxSteps(this.deps.settings);
		// The loop turns an error into plain text, so the provider is watched to keep the error with its code.
		const watched = this.watchProvider(resolved.provider);
		const session = new ChatSession({
			provider: watched,
			model: this.model,
			system: typeof this.deps.systemPrompt === 'function' ? this.deps.systemPrompt(turnMode, { mcp: mcpTools.length > 0, diagnostics: this.deps.tools?.get('get_diagnostics') !== undefined, skills: skillNames }) : this.deps.systemPrompt,
			// ask_user needs a way to ask, so it exists only when the host also offers tools.
			tools: this.offeredTools(turnMode, watched, turnEvents, mcpTools, skillNames.length > 0),
			approval: this.approvalPort,
			maxSteps: this.turnMaxSteps,
			contextWindow: resolveContextWindow(this.deps.settings),
			events: turnEvents,
			newId: this.newId,
			initialMessages: this.history,
		});
		try {
			await session.send(composed, abort.signal);
			this.history = session.history;
		} catch (error) {
			const messageText = this.failureText(error instanceof Error ? error.message : String(error), apiKey);
			this.transcript.push({ kind: 'error', id: this.newId(), text: messageText });
		} finally {
			// Whatever ended the reply, the changes it made are kept so they can be undone.
			if (this.deps.checkpoints?.store.end(this.commandRan, this.mcpRan) === 'too_large') {
				this.transcript.push({ kind: 'notice', id: this.newId(), text: 'The changes in this reply are too large to undo.' });
			}
			this.running = false;
			this.abort = undefined;
			// A card must never stay "running" once the turn is over, whatever ended it.
			this.recoveryCalls.clear();
			this.transcript = this.transcript.map((item) =>
				item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting') ? { ...item, state: 'cancelled' } : item
			);
			const saving = this.saveConversation();
			if (!this.disposed) {
				await this.pushState();
			}
			await saving;
			if (this.disposed) {
				this.history = [];
				this.transcript = [];
			}
			endTurn();
			if (completed && !secretRead && reply.length >= 80 && suggestionGeneration === this.suggestionGeneration) {
				void this.startSuggestions(resolved.provider, turnModel, text, reply, suggestionGeneration);
			}
		}
	}

	private clearSuggestions(): void {
		this.suggestionGeneration++;
		this.suggestionAbort?.abort();
		this.suggestionAbort = undefined;
		this.suggestions = [];
	}

	/**
	 * Whether suggestions are on right now, in one order: no suggestion capability (a host that does not offer them) is
	 * off; an explicit user preference is used as saved; otherwise the current Mittr session decides, on while signed
	 * in, off when signed out or the session cannot be read. The same value drives the Settings switch and the request
	 * gate, so a saved `false` is never replaced by the signed-in default.
	 */
	private async suggestionsOn(): Promise<boolean> {
		if (!this.deps.suggestions) {
			return false;
		}
		const preference = this.deps.suggestions.enabled();
		if (preference !== undefined) {
			return preference;
		}
		const mittr = this.deps.mittr;
		if (!mittr) {
			return false;
		}
		try {
			return (await mittr.session.status()).signedIn;
		} catch {
			return false;
		}
	}

	/** Diagnostics are best effort and must not prevent or reject a suggestion request. */
	private logSuggestion(message: string): void {
		try { this.deps.log?.info(message); } catch { /* The optional log sink may be unavailable. */ }
	}

	private async startSuggestions(provider: LLMProvider, model: string, user: string, reply: string, generation: number): Promise<void> {
		if (!(await this.suggestionsOn()) || this.disposed || this.running || this.interactions.current() || this.historyOpen || this.settingsOpen) { return; }
		const abort = new AbortController();
		this.suggestionAbort = abort;
		const timer = setTimeout(() => abort.abort(), 15_000);
		try {
			this.logSuggestion('Suggested next prompts request started.');
			const result = await suggest(provider, suggestionRequest(model, user, reply), abort.signal);
			if (!abort.signal.aborted && !this.disposed && generation === this.suggestionGeneration && (await this.suggestionsOn())) {
				this.suggestions = result;
				await this.pushState();
			}
		} catch {
			// Do not log provider text: it may contain credentials or conversation content.
			this.logSuggestion('Suggested next prompts were unavailable.');
		} finally {
			clearTimeout(timer);
			if (this.suggestionAbort === abort) { this.suggestionAbort = undefined; }
		}
	}

	/** The same provider, but a `ProviderError` that passes through is remembered so its code can be acted on. */
	private watchProvider(provider: LLMProvider): LLMProvider {
		const watch = async function* (this: ChatController, source: AsyncIterable<LLMChunk>): AsyncIterable<LLMChunk> {
			try {
				yield* source;
			} catch (error) {
				if (error instanceof ProviderError) {
					this.turnFailure = error;
				}
				throw error;
			}
		}.bind(this);
		return {
			id: provider.id,
			...(provider.endpoint !== undefined ? { endpoint: provider.endpoint } : {}),
			stream: (request, signal) => watch(provider.stream(request, signal)),
		};
	}

	/**
	 * The text for a failed turn. A gateway code gets the host's own words; anything else keeps the adapter's message.
	 * A withdrawn model also reloads the catalog, so the list the tab shows is current.
	 */
	private failureText(message: string, apiKey: string | undefined): string {
		const failure = this.turnFailure;
		const own = failure ? describeGatewayFailure(failure) : undefined;
		if (failure && this.deps.mittr) {
			const catalog = this.deps.mittr.catalog;
			void catalog.reloadIfWithdrawn(failure).then((reloaded) => (reloaded && !this.disposed ? this.pushState() : undefined));
		}
		return redactKey(own ?? message, apiKey);
	}

	/** Opens the browser at Mittr. A browser that cannot be opened is said in the chat. */
	private async startSignIn(): Promise<void> {
		const mittr = this.deps.mittr;
		if (!mittr) {
			return;
		}
		const started = await mittr.session.startSignIn();
		if (!started.ok) {
			this.transcript.push({ kind: 'error', id: this.newId(), text: started.message });
		}
		await this.pushState();
	}

	/**
	 * Called by the editor with the code from the browser. The session decides whether it belongs to a sign-in started
	 * here. On success the models are loaded; what went wrong is said in the chat, never with a token in it.
	 */
	async completeSignIn(code: string | undefined): Promise<SignInOutcome> {
		const mittr = this.deps.mittr;
		if (!mittr || this.disposed) {
			return { kind: 'ignored' };
		}
		await this.initialization;
		const outcome = await mittr.session.completeSignIn(code);
		if (outcome.kind === 'signed_in') {
			await this.turn;
			// The open conversation is saved first; it is then either the latest one (and stays open) or replaced by it.
			await this.saveConversation();
			const restoreGeneration = this.conversationGeneration;
			const currentId = this.conversationId;
			// A conversation that could not be saved is never replaced, so nothing unsaved is lost.
			const unsaved = this.dirty && this.transcript.some((item) => item.kind === 'message');
			this.setupIssue = this.setupIssue?.kind === 'not_signed_in' ? undefined : this.setupIssue;
			this.configuredMittrModel = this.provider === 'mittr' && this.model !== '';
			mittr.catalog.clear();
			const loaded = await mittr.catalog.load();
			if (loaded.ok) {
				this.reconcileConfiguredMittrModel(loaded.models);
			}
			if (!unsaved) {
				await this.restoreLatestConversation({ keepId: currentId, canApply: () => this.conversationGeneration === restoreGeneration });
			}
			// Added after the restore so the notice is shown in whichever conversation ends up open.
			if (loaded.ok && loaded.models.length === 0) {
				this.transcript.push({ kind: 'notice', id: this.newId(), text: NO_MODELS_NOTICE });
			}
		} else if (outcome.kind === 'expired' || outcome.kind === 'failed') {
			this.transcript.push({ kind: 'error', id: this.newId(), text: outcome.message });
		}
		if (outcome.kind !== 'ignored') {
			await this.pushState();
		}
		return outcome;
	}

	/** Reconciles the model after a session change observed outside the sign-in callback. */
	async refreshMittrModels(): Promise<void> {
		await this.refreshMittrSessionState();
	}

	private async refreshMittrSessionState(): Promise<void> {
		this.clearSuggestions();
		const mittr = this.deps.mittr;
		if (!mittr) {
			return;
		}
		this.mittrSessionGeneration++;
		mittr.catalog.invalidate();
		const explicitSelection = this.provider === 'mittr' && !this.configuredMittrModel ? this.model : undefined;
		if (this.provider === 'mittr') {
			this.model = '';
			this.configuredMittrModel = false;
		}
		if (this.disposed) {
			return;
		}
		const generation = this.mittrSessionGeneration;
		const status = await mittr.session.status();
		if (generation !== this.mittrSessionGeneration || this.disposed) {
			return;
		}
		if (!status.signedIn) {
			mittr.catalog.clear();
			if (this.provider === 'mittr') {
				this.model = '';
				this.configuredMittrModel = false;
			}
			await this.pushState();
			return;
		}
		const loaded = await mittr.catalog.load();
		if (generation !== this.mittrSessionGeneration || this.disposed) {
			return;
		}
		if (loaded.ok) {
			if (this.provider === 'mittr') {
				if (explicitSelection && loaded.models.some((model) => model.alias === explicitSelection)) {
					this.model = explicitSelection;
				} else {
					this.reconcileConfiguredMittrModel(loaded.models);
				}
			}
			await this.pushState();
		} else {
			if (explicitSelection && this.provider === 'mittr') {
				this.model = explicitSelection;
			}
			await this.pushState();
		}
	}

	private async signOut(): Promise<void> {
		this.clearSuggestions();
		const mittr = this.deps.mittr;
		if (!mittr) {
			return;
		}
		mittr.catalog.clear();
		this.model = '';
		this.configuredMittrModel = false;
		await mittr.session.signOut();
		mittr.catalog.clear();
		await this.pushState();
	}

	private offeredTools(mode: ModeId, provider: LLMProvider, events: EventSink, mcpTools: Tool[], withSkills: boolean): ToolRegistry | undefined {
		let tools = this.deps.tools?.extend(createAskUserTool(this.interactions));
		// A sub-agent has only what `deps.tools` holds (the read tools): no way to change anything, ask, or delegate again.
		if (tools && this.deps.tools) {
			tools = tools.extend(
				createDelegateTool({
					provider,
					model: this.model,
					system: subAgentPromptFor(this.deps.tools.get('get_diagnostics') !== undefined),
					tools: this.deps.tools,
					approval: this.approvalPort,
					events,
					contextWindow: resolveContextWindow(this.deps.settings),
					newId: this.newId,
				})
			);
		}
		const skillsDep = this.deps.skills;
		if (withSkills && skillsDep) {
			tools = tools?.extend(createLoadSkillTool({ fs: skillsDep.fs, trusted: skillsDep.trusted }));
		}
		for (const tool of this.deps.changeTools ?? []) {
			tools = tools?.extend(tool);
		}
		// The tools of the user's MCP servers exist only in Code mode (the other modes name their tools one by one).
		for (const tool of mode === 'code' ? mcpTools : []) {
			tools = tools?.extend(tool);
		}
		// The mode is the limit: a tool it does not allow is not offered, so a call to it is an unknown tool.
		return tools && filterTools(tools, mode);
	}

	private onEvent(event: AgentEvent, apiKey: string | undefined): void {
		if (this.disposed) {
			return;
		}
		let forwarded: AgentEvent = event;
		switch (event.type) {
			case 'message_delta': {
				const existing = this.findAssistant(event.messageId);
				if (existing) {
					existing.message.content += event.text;
				} else {
					this.transcript.push({
						kind: 'message',
						message: { id: event.messageId, role: 'assistant', content: event.text },
					});
				}
				break;
			}
			case 'message_done': {
				const existing = this.findAssistant(event.message.id);
				if (existing) {
					existing.message.content = event.message.content;
				} else {
					this.transcript.push({ kind: 'message', message: { ...event.message } });
				}
				break;
			}
			case 'tool_call':
				this.recoveryCalls.set(event.call.id, structuredClone(event.call));
				this.transcript = applyToolEvent(this.transcript, event);
				if (event.call.name === 'run_command') {
					this.commandRan = true;
				}
				if (this.mcpNames.has(event.call.name)) {
					this.mcpRan = true;
				}
				// Remember a read of a secret-looking file, so what it returned is never written to disk.
				if (event.call.name === 'read_file' && isSecretFileName(String((event.call.input as { path?: unknown } | undefined)?.path ?? ''))) {
					this.secretCalls.add(event.call.id);
				}
				break;
			case 'tool_result':
				this.recoveryCalls.delete(event.result.callId);
				this.transcript = applyToolEvent(this.transcript, event);
				// The UI never shows what a tool returned, so a successful result's text is not sent to it at all. A tool
				// that gives a reason for cards (a command, whose output is data) has only that reason sent, never its output.
				if (event.result.ok) {
					forwarded = { type: 'tool_result', result: { ...event.result, output: '' } };
				} else if (event.result.reason !== undefined) {
					forwarded = { type: 'tool_result', result: { ...event.result, output: event.result.reason } };
				}
				break;
			case 'context_condensed':
				// Never silent: the user is told what was removed from what the model sees. The chat itself is untouched.
				this.transcript.push({ kind: 'notice', id: this.newId(), text: describeCondense(event.report) });
				void this.pushState();
				break;
			case 'done':
				if (event.reason === 'completed' && event.truncated) {
					// Neutral on purpose: a cut-off reply is not a failure, and the reply itself is kept.
					this.transcript.push({ kind: 'notice', id: this.newId(), text: CUT_OFF_NOTICE });
				}
				if (event.reason === 'step_limit') {
					this.transcript.push({
						kind: 'notice',
						id: this.newId(),
						text: `The assistant stopped after ${this.turnMaxSteps} steps because that is the step limit (setting: mittrCoder.maxSteps). Send a message to continue.`,
					});
				}
				break;
			case 'error': {
				const text = this.failureText(event.message, apiKey);
				forwarded = { type: 'error', message: text };
				this.transcript.push({ kind: 'error', id: this.newId(), text });
				this.deps.log?.info(`Chat error: ${text}`);
				break;
			}
			default:
				break;
		}
		this.deps.panel.post({ type: 'event', event: forwarded });
	}

	private findAssistant(id: string): Extract<TranscriptItem, { kind: 'message' }> | undefined {
		for (let i = this.transcript.length - 1; i >= 0; i--) {
			const item = this.transcript[i];
			if (item.kind === 'message' && item.message.id === id) {
				return item;
			}
		}
		return undefined;
	}

	/** The open request changed: show its call as waiting, tell the host, and push the state. */
	/** A call was approved by the user's own settings: its card says so. */
	private onAutoApproved(request: { callId: string }): void {
		if (this.disposed) {
			return;
		}
		this.transcript = this.transcript.map((item) => (item.kind === 'tool' && item.id === request.callId ? { ...item, auto: true as const } : item));
		void this.pushState();
	}

	private onPendingChange(): void {
		if (this.disposed) {
			return;
		}
		const open = this.interactions.current();
		if (open && (this.suggestionAbort || this.suggestions.length)) { this.clearSuggestions(); }
		this.transcript = this.transcript.map((item) => {
			if (item.kind !== 'tool') {
				return item;
			}
			if (open && item.id === open.callId && item.state === 'running') {
				return { ...item, state: 'waiting' };
			}
			if (item.state === 'waiting' && (!open || item.id !== open.callId)) {
				return { ...item, state: 'running' };
			}
			return item;
		});
		this.deps.panel.waiting?.(this.interactions.count());
		void this.pushState();
	}

	private async newChat(): Promise<void> {
		this.explicitRecoveryCancel = true;
		this.abort?.abort();
		this.interactions.cancelAll();
		// The turn that was running ends first (and adds its last messages), then the conversation is saved and left.
		await this.turn;
		await this.saveConversation();
		this.history = [];
		this.transcript = [];
		this.conversationId = undefined;
		this.title = undefined;
		this.secretCalls = new Set();
		this.dirty = false;
		this.historyOpen = false;
		this.settingsOpen = false;
		this.historyError = undefined;
		this.mentions = [];
		this.mentionNotice = undefined;
		this.pinned = undefined;
		this.skill = undefined;
		this.skillNotice = undefined;
		this.mode = 'code';
		this.clearCheckpoints();
		this.setupIssue = undefined;
		this.toggles = { fileEnabled: true, selectionEnabled: true };
		await this.pushState();
	}

	private async searchMentions(id: number, query: string): Promise<void> {
		const files = this.deps.mentions?.files;
		if (!files) {
			this.deps.panel.post({ type: 'mention_results', id, paths: [], incomplete: false });
			return;
		}
		try {
			const listed = await files.list();
			this.deps.panel.post({ type: 'mention_results', id, paths: rankPaths(listed.paths, query), incomplete: listed.incomplete });
		} catch {
			this.deps.panel.post({ type: 'mention_results', id, paths: [], incomplete: true });
		}
	}

	/** Adds a file the user chose. The path is checked here, whatever the UI says it offered. */
	private async addMention(raw: string): Promise<void> {
		if (!this.deps.mentions) {
			return;
		}
		const checked = checkMention(raw);
		if (!checked.ok) {
			this.mentionNotice = checked.notice;
		} else if (this.mentions.includes(checked.path)) {
			this.mentionNotice = undefined;
		} else if (this.mentions.length >= MAX_MENTIONS) {
			this.mentionNotice = `At most ${MAX_MENTIONS} files can be mentioned in one message, so ${checked.path} was not added.`;
		} else {
			this.mentions.push(checked.path);
			this.mentionNotice = undefined;
		}
		await this.pushState();
	}

	/** Answers a `/` search. In a workspace that is not trusted nothing is listed and the reason is given; the listing is read fresh every time. */
	private async searchSkills(id: number, query: string): Promise<void> {
		const skills = this.deps.skills;
		if (!skills) {
			this.deps.panel.post({ type: 'skill_results', id, skills: [] });
			return;
		}
		if (!skills.trusted()) {
			this.deps.panel.post({ type: 'skill_results', id, skills: [], reason: 'Skills need a trusted workspace.' });
			return;
		}
		try {
			const needle = query.trim().toLowerCase();
			const all = await listSkills(skills.fs);
			this.deps.panel.post({ type: 'skill_results', id, skills: all.filter((s) => s.name.includes(needle)) });
		} catch {
			this.deps.panel.post({ type: 'skill_results', id, skills: [] });
		}
	}

	/**
	 * Adds the skill the user chose. The name is checked again against the host's own listing (the same check that runs
	 * when the message is sent), so a name the UI should never have offered is refused here and never shown as a chip.
	 * A second skill replaces the first and the user is told.
	 */
	private async addSkill(name: string): Promise<void> {
		const skills = this.deps.skills;
		if (!skills) {
			return;
		}
		if (!skills.trusted()) {
			this.skillNotice = 'Skills need a trusted workspace, so nothing was attached.';
		} else {
			const checked = await attachSkill(name, skills.fs);
			if (!checked.attachment) {
				this.skillNotice = checked.notice;
			} else if (this.skill !== undefined && this.skill !== name) {
				this.skillNotice = `The skill ${this.skill} was replaced by ${name}.`;
				this.skill = name;
			} else {
				this.skill = name;
				this.skillNotice = undefined;
			}
		}
		await this.pushState();
	}

	/** The changes of the replies so far and the note for the assistant are forgotten: the conversation they belong to is gone. */
	private clearCheckpoints(): void {
		this.deps.checkpoints?.store.clear();
		this.undoNote = undefined;
	}

	/** Takes back the newest reply's changes for the user, only between replies and only for the checkpoint the chat showed. */
	private async undoChanges(id: string): Promise<void> {
		const c = this.deps.checkpoints;
		if (!c || this.running || this.starting) {
			return;
		}
		const report = await c.store.undo(id, c.files);
		if (!report) {
			return;
		}
		this.transcript.push({ kind: 'notice', id: this.newId(), text: describeUndo(report) });
		this.undoNote = undoNote(report);
		this.dirty = true;
		await this.pushState();
	}

	/** Only between turns and only to a known mode, so a turn never changes its tools halfway. */
	private async setMode(mode: ModeId): Promise<void> {
		if (this.running || this.starting || !isModeId(mode)) {
			return;
		}
		if (mode !== this.mode) {
			this.mode = mode;
			this.dirty = true;
		}
		await this.pushState();
	}

	private async setModel(message: Extract<WebviewToHost, { type: 'set_model' }>): Promise<void> {
		if (this.running) {
			return;
		}
		this.clearSuggestions();
		// A host with no sign-in (the terminal, `mittr serve`) cannot use Mittr. Say so and change nothing.
		if (message.provider === 'mittr' && !this.deps.mittr) {
			this.transcript.push({ kind: 'error', id: this.newId(), text: EDITOR_ONLY_NOTICE });
			await this.pushState();
			return;
		}
		this.provider = message.provider;
		this.model = message.model.trim();
		this.configuredMittrModel = false;
		// A Mittr alias is picked from the account's own list, so it is not a name to suggest for other providers.
		if (this.model && this.provider !== 'mittr') {
			this.recentModels = [this.model, ...this.recentModels.filter((m) => m !== this.model)].slice(
				0,
				MAX_RECENT_MODELS
			);
		}
		this.setupIssue = undefined;
		if (this.provider === 'mittr') {
			await this.ensureMittrModels();
		}
		await this.pushState();
	}

	/**
	 * Loads the model list when someone is signed in and it is empty, for example after the editor restarted with a stored
	 * session or when `mittr` was just chosen. Nothing is asked of the server when the list is already there or nobody is
	 * signed in.
	 */
	private async ensureMittrModels(): Promise<void> {
		const mittr = this.deps.mittr;
		if (!mittr) {
			return;
		}
		let models = mittr.catalog.models();
		if (models.length === 0) {
			if (!(await mittr.session.status()).signedIn) {
				return;
			}
			const loaded = await mittr.catalog.load();
			if (!loaded.ok) {
				return;
			}
			models = loaded.models;
			if (models.length === 0) {
				this.transcript.push({ kind: 'notice', id: this.newId(), text: NO_MODELS_NOTICE });
			}
		}
		this.reconcileConfiguredMittrModel(models);
	}

	private reconcileConfiguredMittrModel(models: ReadonlyArray<{ alias: string }>): void {
		// The global model setting can belong to another provider. Only trust it for Mittr
		// when the account catalog confirms the alias; explicit selections remain untouched.
		if (this.configuredMittrModel && this.provider === 'mittr') {
			if (!models.some((model) => model.alias === this.model)) {
				this.model = '';
			}
			this.configuredMittrModel = false;
		}
		if (this.provider === 'mittr' && !this.model && models.length > 0) {
			this.model = models[0].alias;
		}
	}

	private async fixSetup(message: Extract<WebviewToHost, { type: 'fix_setup' }>): Promise<void> {
		if (message.action === 'set_key') {
			// `mittr` has no key, so with no provider named the user picks one from the key providers.
			await this.deps.setup.setKey(message.provider ?? (usesApiKey(this.provider) ? this.provider : undefined));
		} else {
			const issue = this.setupIssue;
			await this.deps.setup.openSettings(issue?.kind === 'missing_base_url' ? issue.setting : undefined);
		}
		this.setupIssue = undefined;
		await this.pushState();
	}

	/** The settings as the page shows them: each one as the rest of the extension reads it, so a bad stored value shows as the default in use. */
	private settingsValues(store: SettingsStorePort, suggestionsEnabled: boolean): { values: SettingsValues; overridden: SettingKey[] } {
		const overridden: SettingKey[] = [];
		const read = (key: SettingKey): unknown => {
			const stored = store.read(key);
			if (stored.overridden) {
				overridden.push(key);
			}
			return stored.value;
		};
		const text = (key: SettingKey): string => {
			const v = read(key);
			return typeof v === 'string' ? v : '';
		};
		const contextWindow = read('contextWindow');
		const commands = read('autoApprove.commands');
		const values: SettingsValues = {
			'suggestions.enabled': suggestionsEnabled,
			'mittr.environment': parseMittrEnvironment(text('mittr.environment')),
			'anthropic.baseUrl': text('anthropic.baseUrl'),
			'openaiCompatible.baseUrl': text('openaiCompatible.baseUrl'),
			'history.enabled': read('history.enabled') !== false,
			maxSteps: normalizeMaxSteps(read('maxSteps')),
			contextWindow: typeof contextWindow === 'number' && Number.isInteger(contextWindow) && contextWindow >= MIN_CONTEXT_WINDOW ? contextWindow : DEFAULT_CONTEXT_WINDOW,
			'autoApprove.editFile': read('autoApprove.editFile') === true,
			'autoApprove.createFile': read('autoApprove.createFile') === true,
			'autoApprove.commands': Array.isArray(commands) ? commands.filter((c, i): c is string => isSimpleCommand(c) && commands.indexOf(c) === i).slice(0, 50) : [],
		};
		return { values, overridden };
	}

	/** What the page shows. Values, names and flags only: no key, token or conversation text. */
	private async settingsView(): Promise<SettingsView | undefined> {
		const page = this.deps.settingsPage;
		if (!page || !this.settingsOpen) {
			return undefined;
		}
		const { values, overridden } = this.settingsValues(page.store, await this.suggestionsOn());
		return {
			values,
			overridden,
			mcp: page.store.mcp(),
			trusted: this.deps.autoApprove?.trusted() ?? this.deps.history?.trusted() ?? true,
			...(this.settingsRefused ? { refused: { ...this.settingsRefused } } : {}),
			...(this.settingsSaved ? { saved: { ...this.settingsSaved } } : {}),
		};
	}

	/**
	 * One change from the page. The page is not trusted: the key and the value are checked again here, the host decides
	 * whether the user must agree, and nothing is written until then. Only the user's own settings are written.
	 */
	private async setSetting(key: SettingKey, value: SettingValue): Promise<void> {
		const page = this.deps.settingsPage;
		if (!page || !this.settingsOpen || this.confirming) {
			return;
		}
		const refuse = async (reason: string): Promise<void> => {
			this.settingsRefused = { key, reason };
			this.settingsSaved = undefined;
			await this.pushState();
		};
		if (lockedWhileRunning(key) && (this.running || this.starting)) {
			await refuse('Wait until the reply has finished, then change this.');
			return;
		}
		const checked = checkSetting(key, value);
		if (!checked.ok) {
			await refuse(checked.reason);
			return;
		}
		const previous = this.settingsValues(page.store, await this.suggestionsOn()).values[key];
		const next = checked.value;
		if (JSON.stringify(previous) === JSON.stringify(next)) {
			this.settingsRefused = undefined;
			await this.pushState();
			return;
		}
		if (needsConfirmation(key, previous, next)) {
			this.confirming = true;
			let agreed = false;
			try {
				agreed = await page.confirm.confirm(confirmationFor(key, previous, next));
			} catch {
				agreed = false;
			} finally {
				this.confirming = false;
			}
			if (this.disposed) {
				return;
			}
			if (!agreed) {
				this.settingsRefused = undefined;
				await this.pushState();
				return;
			}
			// A reply may have started while the dialog was open.
			if (lockedWhileRunning(key) && (this.running || this.starting)) {
				await refuse('A reply started while you were deciding. Nothing was changed.');
				return;
			}
		}
		try {
			await page.store.write(key, next);
		} catch (error) {
			await refuse(`Could not save: ${error instanceof Error ? error.message : String(error)}`);
			return;
		}
		this.settingsRefused = undefined;
		this.settingsSaved = { key, seq: ++this.settingsSeq };
		if (key === 'suggestions.enabled' && next === false) { this.clearSuggestions(); }
		await this.pushState();
		if (key === 'mittr.environment') {
			await this.refreshMittrSessionState();
		}
	}

	/** Saving is on: there is a store, the setting is on, and the workspace is trusted. */
	private savingOn(): boolean {
		const h = this.deps.history;
		return !!h && h.enabled() && h.trusted();
	}

	/** Saves the conversation if saving is on and something changed. The copy is made now; the write may finish later. */
	private async saveConversation(): Promise<void> {
		const h = this.deps.history;
		if (!h || !this.savingOn() || !this.dirty || !this.transcript.some((i) => i.kind === 'message') || this.history.length === 0) {
			return;
		}
		const now = (this.deps.now ?? Date.now)();
		this.conversationId ??= this.newId().replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64);
		if (this.createdAt === 0) {
			this.createdAt = now;
		}
		const saved = prepareForSave({
			id: this.conversationId,
			title: this.title,
			createdAt: this.createdAt,
			updatedAt: now,
			history: this.history,
			transcript: this.transcript,
			secretCalls: this.secretCalls,
			mode: this.mode,
		});
		this.title = saved.title;
		this.dirty = false;
		try {
			await h.store.save(saved);
		} catch (error) {
			this.dirty = true;
			this.deps.log?.info(`Could not save the conversation: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private async openConversation(id: string): Promise<void> {
		const h = this.deps.history;
		if (!h || this.running || !this.savingOn()) {
			return;
		}
		const loaded = await h.store.load(id);
		if (!loaded.ok) {
			this.historyError = `Could not open that conversation: ${loaded.reason}.`;
			await this.pushState();
			return;
		}
		// The one that is open is saved first, so nothing is lost by switching.
		await this.saveConversation();
		this.hydrateConversation(loaded.value);
		this.historyOpen = false;
		this.historyError = undefined;
		await this.pushState();
	}

	private hydrateConversation(conversation: StoredConversation): void {
		this.history = conversation.history;
		this.transcript = conversation.transcript.map((item) =>
			item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting') ? { ...item, state: 'cancelled' as const } : item
		);
		this.conversationId = conversation.id;
		this.createdAt = conversation.createdAt;
		this.pinned = undefined;
		this.title = conversation.title;
		this.mode = conversation.mode ?? 'code';
		this.clearCheckpoints();
		this.secretCalls = new Set();
		this.dirty = false;
		this.historyOpen = false;
		this.historyError = undefined;
	}

	/**
	 * Checks the Mittr session when no provider is explicitly configured, so the default respects an active session.
	 * Runs before the first message is handled, as part of `this.initialization`.
	 */
	private async resolveProviderDefault(): Promise<void> {
		const mittr = this.deps.mittr;
		if (!mittr) {
			return;
		}
		const configured = this.deps.settings.get('provider');
		if (isProviderId(configured)) {
			return;
		}
		try {
			const status = await mittr.session.status();
			if (this.disposed) {
				return;
			}
			if (status.signedIn) {
				this.provider = 'mittr';
				this.configuredMittrModel = this.model !== '';
				if (this.model && this.provider !== 'mittr') {
					this.recentModels.push(this.model);
				}
			}
		} catch {
			// Fall back to the constructor default (anthropic) if the session check fails.
		}
	}

	/**
	 * Opens the newest saved conversation that loads. When nothing can be restored the open conversation is left as it
	 * is. `keepId` is the conversation already open: if it is the newest, it stays open untouched (checkpoints, secret
	 * markers and all). `canApply` is checked last, so a New chat or an explicit open made meanwhile wins.
	 */
	private async restoreLatestConversation(options: { keepId?: string; canApply?: () => boolean } = {}): Promise<void> {
		const h = this.deps.history;
		const canApply = options.canApply ?? (() => true);
		if (!h || h.restoreLatest !== true || !this.savingOn() || this.disposed) {
			return;
		}
		try {
			const summaries = await h.store.list();
			for (const summary of summaries) {
				if (summary.id === options.keepId) {
					return;
				}
				const loaded = await h.store.load(summary.id);
				if (loaded.ok) {
					if (canApply() && !this.disposed) {
						this.hydrateConversation(loaded.value);
					}
					return;
				}
			}
		} catch (error) {
			this.deps.log?.info(`Could not restore the latest conversation: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private async deleteConversation(id: string): Promise<void> {
		const h = this.deps.history;
		if (!h || this.running || !this.savingOn()) {
			return;
		}
		try {
			await h.store.delete(id);
			this.historyError = undefined;
			if (id === this.conversationId) {
				// The tab keeps it, but it is saved again only after the user goes on.
				this.dirty = false;
			}
		} catch (error) {
			this.historyError = `Could not delete that conversation: ${error instanceof Error ? error.message : String(error)}`;
		}
		await this.pushState();
	}

	private async deleteAllConversations(): Promise<void> {
		const h = this.deps.history;
		if (!h || this.running || !this.savingOn()) {
			return;
		}
		try {
			await h.store.deleteAll();
			this.historyError = undefined;
			this.dirty = false;
		} catch (error) {
			this.historyError = `Could not delete the conversations: ${error instanceof Error ? error.message : String(error)}`;
		}
		await this.pushState();
	}

	/**
	 * An editor quick action: checks the captured editor state, asks the page to fill the empty message box with the
	 * action's prompt, and pins the captured selection only when the page confirms it did. It never sends, answers a
	 * request, or changes the mode, the model or a setting. Resolves with what happened, so the editor can say why not.
	 */
	async quickAction(request: QuickActionRequest): Promise<QuickActionOutcome> {
		const started = await this.startQuickAction(request);
		return started.ok ? started.outcome : started;
	}

	/**
	 * The first half of `quickAction`: checks, and when it can go ahead asks the page to fill the box. Resolves at once
	 * with a refusal, or with `outcome`, which settles when the page answers. The editor opens the chat only when it
	 * goes ahead, so a refused action changes nothing on screen.
	 */
	async startQuickAction(request: QuickActionRequest): Promise<{ ok: true; outcome: Promise<QuickActionOutcome> } | { ok: false; reason: string }> {
		await this.initialization;
		if (this.disposed) {
			return { ok: false, reason: 'The chat is closed.' };
		}
		const selection = request.snapshot?.selection;
		const offer = offerContext(request.snapshot);
		if (!request.snapshot || !selection || selection.text === '') {
			return { ok: false, reason: 'Select some code first.' };
		}
		if (offer.path === undefined) {
			return { ok: false, reason: offer.notice ?? 'This document cannot be attached.' };
		}
		// A waiting request is checked first: a reply is also running then, but answering is what the person has to do.
		if (this.interactions.current()) {
			return { ok: false, reason: 'Answer the waiting request in the chat first.' };
		}
		if (this.running || this.starting) {
			return { ok: false, reason: 'Wait for the reply to finish, or stop it, before using a Mittr Code action.' };
		}
		const action = QUICK_ACTIONS[request.action];
		const pinned = pinContext(
			{ path: offer.path, text: selection.text, startLine: selection.startLine, endLine: selection.endLine },
			action.problems ? (request.problems ?? []) : undefined
		);
		// A newer action replaces one the page has not answered yet.
		this.pendingFill?.settle({ ok: false, reason: 'A newer Mittr Code action replaced this one.' });
		const id = ++this.fillSeq;
		const outcome = new Promise<QuickActionOutcome>((resolve) => {
			this.pendingFill = { id, action: request.action, pinned, settle: resolve };
		});
		this.deps.panel.post({ type: 'fill_draft', id, text: action.prompt });
		return { ok: true, outcome };
	}

	private pendingFillText(fill: NonNullable<ChatController['pendingFill']>): string {
		return QUICK_ACTIONS[fill.action].prompt;
	}

	private async onDraftFillResult(id: number, applied: boolean): Promise<void> {
		const fill = this.pendingFill;
		if (!fill || fill.id !== id) {
			return;
		}
		this.pendingFill = undefined;
		// The page filled the box, but a reply or a request may have started meanwhile: then nothing is pinned.
		if (!applied || this.running || this.starting || this.interactions.current()) {
			fill.settle({ ok: false, reason: applied ? 'The chat became busy, so nothing was attached.' : 'The message box is not empty, or the chat is waiting for an answer.' });
			return;
		}
		this.pinned = fill.pinned;
		this.clearSuggestions();
		this.historyOpen = false;
		this.settingsOpen = false;
		await this.pushState();
		fill.settle({ ok: true });
	}

	private async buildState(): Promise<PanelState> {
		// Await first, then copy everything synchronously, so no delta can land between the copy and the post.
		const entries = this.historyOpen && this.savingOn() && this.deps.history ? await this.deps.history.store.list().catch(() => []) : [];
		const providers = await this.deps.keys.status();
		const offer = offerContext(this.deps.editor.current());
		const open = this.interactions.current();
		const pending = open ? structuredClone(open) : undefined;
		const kinds = this.policy.kinds();
		const settings = await this.settingsView();
		// Between replies only: the chat gets paths and actions, never the text the checkpoint holds.
		const checkpoint = this.running ? undefined : this.deps.checkpoints?.store.view();
		return {
			...(this.suggestions.length ? { suggestions: [...this.suggestions] } : {}),
			transcript: this.transcript.map((item) =>
				item.kind === 'message' ? { ...item, message: { ...item.message } } : { ...item }
			),
			running: this.running,
			provider: this.provider,
			model: this.model,
			recentModels: [...this.recentModels],
			providers,
			...(this.deps.mittr ? { mittrModels: this.deps.mittr.catalog.models().map(({ alias, label }) => ({ alias, label })) } : {}),
			setupIssue: this.setupIssue,
			chips: this.pinned ? pinnedChips(this.pinned) : buildChips(offer, this.toggles),
			contextNotice: [this.pinned ? undefined : offer.notice, this.mentionNotice, this.skillNotice].filter((n): n is string => !!n).join(' ') || undefined,
			mentions: [...this.mentions],
			...(this.skill !== undefined ? { skill: { name: this.skill } } : {}),
			mode: this.mode,
			...(checkpoint ? { checkpoint } : {}),
			...(pending ? { pending } : {}),
			...(kinds.length > 0 ? { autoApprove: { kinds, paused: this.policy.paused } } : {}),
			...(settings ? { settings } : {}),
			...(this.historyOpen ? { history: { entries, enabled: this.savingOn(), ...(this.historyError ? { error: this.historyError } : {}) } } : {}),
		};
	}

	private async pushState(): Promise<void> {
		const state = await this.buildState();
		if (!this.disposed) {
			this.deps.panel.post({ type: 'state', state });
		}
	}

	private async pushSnapshot(): Promise<void> {
		const state = await this.buildState();
		if (!this.disposed) {
			this.deps.panel.post({ type: 'snapshot', state });
		}
	}
}

export type QuickActionOutcome = { ok: true } | { ok: false; reason: string };

export interface QuickActionRequest {
	action: QuickActionId;
	/** The editor the command ran in, as it was then. */
	snapshot: EditorSnapshot | undefined;
	/** What the editor reports for that file; only Fix uses it. */
	problems?: readonly DiagnosticItem[];
}

function pinnedChips(pinned: PinnedContext): ContextChip[] {
	const { selection, problems } = pinned;
	return [
		{ kind: 'pinned_selection', path: selection.path, startLine: selection.startLine, endLine: selection.endLine, truncated: selection.truncated, enabled: true },
		...(problems
			? [{ kind: 'problems' as const, path: problems.path, startLine: problems.startLine, endLine: problems.endLine, count: problems.count, truncated: problems.truncated, enabled: true }]
			: []),
	];
}
