import type { HistoryMessage } from '@mittr/protocol';
import { runChatTurn, type ChatTurnResult } from './agent';
import { cloneHistory } from './history';
import { defaultIdGenerator, type IdGenerator } from './ids';
import type { ApprovalPort, EventSink } from './ports';
import type { LLMProvider } from './provider';
import type { ToolRegistry } from './tools/tool';

export interface ChatSessionOptions {
	provider: LLMProvider;
	model: string;
	system?: string;
	events: EventSink;
	newId?: IdGenerator;
	/** Earlier turns to start from; copied in, so later changes to the array do not affect the session. */
	initialMessages?: HistoryMessage[];
	/** Tools the assistant may use. Without any, every turn is a single text-only reply. */
	tools?: ToolRegistry;
	/** Requests to the provider allowed per user message. See `normalizeMaxSteps`. */
	maxSteps?: number;
	/** How to ask the user. Without it, calls that need approval are refused. */
	approval?: ApprovalPort;
	/** The context window in tokens; see `RunChatTurnOptions.contextWindow`. */
	contextWindow?: number;
}

/**
 * In-memory conversation. Owns the history rules: append what a turn completed (assistant messages with
 * their tool calls, and tool results), keep partial text on cancel or failure, and roll the user message back
 * when nothing in the turn completed.
 */
export class ChatSession {
	private messages: HistoryMessage[] = [];
	private running = false;
	private readonly newId: IdGenerator;

	constructor(private readonly options: ChatSessionOptions) {
		this.newId = options.newId ?? defaultIdGenerator;
		this.messages = cloneHistory(options.initialMessages ?? []);
	}

	/** A copy of the conversation so far. */
	get history(): HistoryMessage[] {
		return cloneHistory(this.messages);
	}

	/** Sends a user message and streams the reply. Rejects if a turn is already running. */
	async send(text: string, signal: AbortSignal = new AbortController().signal): Promise<ChatTurnResult> {
		if (this.running) {
			throw new Error('A turn is already running for this session.');
		}
		this.running = true;
		try {
			const user: HistoryMessage = { id: this.newId(), role: 'user', content: text };
			const result = await runChatTurn({
				provider: this.options.provider,
				model: this.options.model,
				system: this.options.system,
				messages: [...this.messages, user],
				events: this.options.events,
				signal,
				newId: this.newId,
				tools: this.options.tools,
				maxSteps: this.options.maxSteps,
				approval: this.options.approval,
				...(this.options.contextWindow === undefined ? {} : { contextWindow: this.options.contextWindow }),
			});
			if (result.history) {
				// The conversation was condensed: keep that. A turn that produced nothing does not keep its user message.
				this.messages = cloneHistory(result.newMessages.length > 0 ? result.history : result.history.slice(0, -1));
			} else if (result.newMessages.length > 0) {
				this.messages.push(user, ...result.newMessages);
			}
			return result;
		} finally {
			this.running = false;
		}
	}
}
