import { ChatSession, createAskUserTool, defaultIdGenerator, type ApprovalPort, type IdGenerator, type Tool, type ToolRegistry } from '@mittr/core';
import { AUTO_APPROVE_MESSAGE_LIMIT, AUTO_APPROVE_OFF, AutoApprovePolicy, AutoApprovingPort, type AutoApproveSettings } from './auto-approve';
import {
	applyToolEvent,
	isProviderId,
	parseWebviewMessage,
	type AgentEvent,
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
	type Toggles,
} from './context';
import { resolveMaxSteps } from './agent-config';
import { KeyStore, redactKey } from './keys';
import { PendingInteractions } from './pending';
import type { EditorPort, LogPort, PanelPort, SetupActionsPort, SettingsPort } from './ports';
import { resolveProvider, type ProviderFactoryDeps, type ResolvedProvider } from './provider-factory';

export interface ControllerDeps {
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
	/** The folder commands run in, shown on the approval card. The host knows it; the assistant does not. */
	workspaceFolder?: () => string | undefined;
	/** System prompt for turns, supplied by the host because the core adds none of its own. */
	systemPrompt?: string;
}

const MAX_RECENT_MODELS = 10;

/**
 * Owns one conversation for the Mittr Code tab: history, the running turn, and what the UI shows.
 * The UI is a view: it sends commands and renders what this class posts. No `vscode` import here.
 */
export class ChatController {
	private history: HistoryMessage[] = [];
	private transcript: TranscriptItem[] = [];
	private running = false;
	private abort: AbortController | undefined;
	private disposed = false;
	private provider: ProviderId;
	private model: string;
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
		const auto = new AutoApprovingPort(this.interactions, this.policy, (request) => this.onAutoApproved(request));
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
		if (this.model) {
			this.recentModels.push(this.model);
		}
	}

	/** Handles one raw message from the UI. Anything that is not a valid message is ignored. */
	async handle(raw: unknown): Promise<void> {
		if (this.disposed) {
			return;
		}
		const message = parseWebviewMessage(raw);
		if (!message) {
			return;
		}
		switch (message.type) {
			case 'ready':
				await this.pushSnapshot();
				return;
			case 'send':
				await this.send(message.text);
				return;
			case 'stop':
				this.abort?.abort();
				this.interactions.cancelAll();
				return;
			case 'approval_response':
			case 'question_response':
				this.interactions.respond(message);
				return;
			case 'new_chat':
				await this.newChat();
				return;
			case 'set_model':
				await this.setModel(message);
				return;
			case 'set_attachments':
				this.toggles = { fileEnabled: message.fileEnabled, selectionEnabled: message.selectionEnabled };
				await this.pushState();
				return;
			case 'fix_setup':
				await this.fixSetup(message);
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
		if (!this.disposed) {
			await this.pushState();
		}
	}

	get isRunning(): boolean {
		return this.running;
	}

	dispose(): void {
		this.disposed = true;
		this.abort?.abort();
		this.interactions.cancelAll();
		this.history = [];
		this.transcript = [];
	}

	private async send(rawText: string): Promise<void> {
		const text = rawText.trim();
		if (!text || this.running) {
			return;
		}
		const resolved = await (this.deps.resolveProvider ?? resolveProvider)(this.provider, this.model, {
			settings: this.deps.settings,
			keys: this.deps.keys,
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
		this.policy.startMessage();

		const attachments = buildAttachments(offerContext(this.deps.editor.current()), this.toggles);
		const composed = composeMessage(text, attachments);
		const userItem: TranscriptItem = {
			kind: 'message',
			message: { id: this.newId(), role: 'user', content: text },
			attachments: attachments.length ? toSentAttachments(attachments) : undefined,
		};
		this.transcript.push(userItem);
		this.running = true;
		const abort = new AbortController();
		this.abort = abort;
		await this.pushState();

		const apiKey = resolved.apiKey;
		this.turnMaxSteps = resolveMaxSteps(this.deps.settings);
		const session = new ChatSession({
			provider: resolved.provider,
			model: this.model,
			system: this.deps.systemPrompt,
			// ask_user needs a way to ask, so it exists only when the host also offers tools.
			tools: this.offeredTools(),
			approval: this.approvalPort,
			maxSteps: this.turnMaxSteps,
			events: { emit: (event) => this.onEvent(event, apiKey) },
			newId: this.newId,
			initialMessages: this.history,
		});
		try {
			await session.send(composed, abort.signal);
			this.history = session.history;
		} catch (error) {
			const messageText = redactKey(error instanceof Error ? error.message : String(error), apiKey);
			this.transcript.push({ kind: 'error', id: this.newId(), text: messageText });
		} finally {
			this.running = false;
			this.abort = undefined;
			// A card must never stay "running" once the turn is over, whatever ended it.
			this.transcript = this.transcript.map((item) =>
				item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting') ? { ...item, state: 'cancelled' } : item
			);
			if (!this.disposed) {
				await this.pushState();
			}
		}
	}

	private offeredTools(): ToolRegistry | undefined {
		let tools = this.deps.tools?.extend(createAskUserTool(this.interactions));
		for (const tool of this.deps.changeTools ?? []) {
			tools = tools?.extend(tool);
		}
		return tools;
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
				this.transcript = applyToolEvent(this.transcript, event);
				break;
			case 'tool_result':
				this.transcript = applyToolEvent(this.transcript, event);
				// The UI never shows what a tool returned, so a successful result's text is not sent to it at all. A tool
				// that gives a reason for cards (a command, whose output is data) has only that reason sent, never its output.
				if (event.result.ok) {
					forwarded = { type: 'tool_result', result: { ...event.result, output: '' } };
				} else if (event.result.reason !== undefined) {
					forwarded = { type: 'tool_result', result: { ...event.result, output: event.result.reason } };
				}
				break;
			case 'done':
				if (event.reason === 'step_limit') {
					this.transcript.push({
						kind: 'notice',
						id: this.newId(),
						text: `The assistant stopped after ${this.turnMaxSteps} steps because that is the step limit (setting: mittrCoder.maxSteps). Send a message to continue.`,
					});
				}
				break;
			case 'error': {
				const text = redactKey(event.message, apiKey);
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
		this.abort?.abort();
		this.interactions.cancelAll();
		this.history = [];
		this.transcript = [];
		this.setupIssue = undefined;
		this.toggles = { fileEnabled: true, selectionEnabled: true };
		await this.pushState();
	}

	private async setModel(message: Extract<WebviewToHost, { type: 'set_model' }>): Promise<void> {
		if (this.running) {
			return;
		}
		this.provider = message.provider;
		this.model = message.model.trim();
		if (this.model) {
			this.recentModels = [this.model, ...this.recentModels.filter((m) => m !== this.model)].slice(
				0,
				MAX_RECENT_MODELS
			);
		}
		this.setupIssue = undefined;
		await this.pushState();
	}

	private async fixSetup(message: Extract<WebviewToHost, { type: 'fix_setup' }>): Promise<void> {
		if (message.action === 'set_key') {
			await this.deps.setup.setKey(message.provider ?? this.provider);
		} else {
			const issue = this.setupIssue;
			await this.deps.setup.openSettings(issue?.kind === 'missing_base_url' ? issue.setting : undefined);
		}
		this.setupIssue = undefined;
		await this.pushState();
	}

	private async buildState(): Promise<PanelState> {
		// Await first, then copy everything synchronously, so no delta can land between the copy and the post.
		const providers = await this.deps.keys.status();
		const offer = offerContext(this.deps.editor.current());
		const open = this.interactions.current();
		const pending = open ? structuredClone(open) : undefined;
		const kinds = this.policy.kinds();
		return {
			transcript: this.transcript.map((item) =>
				item.kind === 'message' ? { ...item, message: { ...item.message } } : { ...item }
			),
			running: this.running,
			provider: this.provider,
			model: this.model,
			recentModels: [...this.recentModels],
			providers,
			setupIssue: this.setupIssue,
			chips: buildChips(offer, this.toggles),
			contextNotice: offer.notice,
			...(pending ? { pending } : {}),
			...(kinds.length > 0 ? { autoApprove: { kinds, paused: this.policy.paused } } : {}),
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
