import type { ChatMessage } from '@mittr/protocol';
import { runChatTurn, type ChatTurnResult } from './agent';
import { defaultIdGenerator, type IdGenerator } from './ids';
import type { EventSink } from './ports';
import type { LLMProvider } from './provider';

export interface ChatSessionOptions {
	provider: LLMProvider;
	model: string;
	system?: string;
	events: EventSink;
	newId?: IdGenerator;
	/** Earlier turns to start from; copied in, so later changes to the array do not affect the session. */
	initialMessages?: ChatMessage[];
}

/**
 * In-memory conversation. Owns the history rules: append on completion, keep partial text on
 * cancel or failure, and roll the user message back when no assistant text arrived.
 */
export class ChatSession {
	private messages: ChatMessage[] = [];
	private running = false;
	private readonly newId: IdGenerator;

	constructor(private readonly options: ChatSessionOptions) {
		this.newId = options.newId ?? defaultIdGenerator;
		this.messages = (options.initialMessages ?? []).map((m) => ({ ...m }));
	}

	/** A copy of the conversation so far. */
	get history(): ChatMessage[] {
		return this.messages.map((m) => ({ ...m }));
	}

	/** Sends a user message and streams the reply. Rejects if a turn is already running. */
	async send(text: string, signal: AbortSignal = new AbortController().signal): Promise<ChatTurnResult> {
		if (this.running) {
			throw new Error('A turn is already running for this session.');
		}
		this.running = true;
		try {
			const user: ChatMessage = { id: this.newId(), role: 'user', content: text };
			const result = await runChatTurn({
				provider: this.options.provider,
				model: this.options.model,
				system: this.options.system,
				messages: [...this.messages, user],
				events: this.options.events,
				signal,
				newId: this.newId,
			});
			if (result.text.length > 0) {
				this.messages.push(user, { id: result.messageId, role: 'assistant', content: result.text });
			}
			return result;
		} finally {
			this.running = false;
		}
	}
}
