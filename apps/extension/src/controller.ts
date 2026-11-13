import { ChatSession, defaultIdGenerator, type IdGenerator } from '@mittr/core';
import {
	isProviderId,
	parseWebviewMessage,
	type AgentEvent,
	type ChatMessage,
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
import { KeyStore, redactKey } from './keys';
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
}

const MAX_RECENT_MODELS = 10;

/**
 * Owns one conversation for the Mittr Code tab: history, the running turn, and what the UI shows.
 * The UI is a view: it sends commands and renders what this class posts. No `vscode` import here.
 */
export class ChatController {
	private history: ChatMessage[] = [];
	private transcript: TranscriptItem[] = [];
	private running = false;
	private abort: AbortController | undefined;
	private disposed = false;
	private provider: ProviderId;
	private model: string;
	private recentModels: string[] = [];
	private toggles: Toggles = { fileEnabled: true, selectionEnabled: true };
	private setupIssue: SetupIssue | undefined;
	private readonly newId: IdGenerator;

	constructor(private readonly deps: ControllerDeps) {
		this.newId = deps.newId ?? defaultIdGenerator;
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
		const session = new ChatSession({
			provider: resolved.provider,
			model: this.model,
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
			if (!this.disposed) {
				await this.pushState();
			}
		}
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

	private async newChat(): Promise<void> {
		this.abort?.abort();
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
