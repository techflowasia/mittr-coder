import type { ChatMessage } from '@mittr/protocol';
import { defaultIdGenerator, type IdGenerator } from './ids';
import type { EventSink } from './ports';
import type { LLMProvider } from './provider';

export interface RunChatTurnOptions {
	provider: LLMProvider;
	model: string;
	/** Passed to the provider unchanged. The core never adds a system prompt of its own. */
	system?: string;
	/** Full conversation to send, ending with the new user message. */
	messages: ChatMessage[];
	events: EventSink;
	signal: AbortSignal;
	newId?: IdGenerator;
}

export interface ChatTurnResult {
	outcome: 'completed' | 'cancelled' | 'error';
	/** Assistant text received so far (full reply when completed). */
	text: string;
	/** Id used for the assistant message and its deltas. */
	messageId: string;
}

/**
 * Runs one text-only chat turn: streams the provider's reply to `events` and ends with a `done` event.
 * Never throws for provider failures or cancellation; they are reported as events and in the result.
 */
export async function runChatTurn(options: RunChatTurnOptions): Promise<ChatTurnResult> {
	const { provider, model, system, messages, events, signal } = options;
	const messageId = (options.newId ?? defaultIdGenerator)();
	let text = '';
	let finished = false;
	let failure: string | undefined;

	try {
		const request = system === undefined ? { model, messages } : { model, system, messages };
		for await (const chunk of provider.stream(request, signal)) {
			if (signal.aborted) {
				break;
			}
			if (chunk.type === 'text') {
				if (chunk.text.length > 0) {
					text += chunk.text;
					events.emit({ type: 'message_delta', messageId, text: chunk.text });
				}
			} else if (chunk.type === 'done') {
				finished = true;
				break;
			}
			// tool_call chunks are ignored: this loop is text-only and adapters never send tool definitions.
		}
	} catch (error) {
		if (!signal.aborted) {
			failure = error instanceof Error ? error.message : String(error);
		}
	}

	if (failure !== undefined) {
		events.emit({ type: 'error', message: failure });
		events.emit({ type: 'done', reason: 'error' });
		return { outcome: 'error', text, messageId };
	}

	if (!finished && signal.aborted) {
		if (text.length > 0) {
			events.emit({ type: 'message_done', message: { id: messageId, role: 'assistant', content: text } });
		}
		events.emit({ type: 'done', reason: 'cancelled' });
		return { outcome: 'cancelled', text, messageId };
	}

	events.emit({ type: 'message_done', message: { id: messageId, role: 'assistant', content: text } });
	events.emit({ type: 'done', reason: 'completed' });
	return { outcome: 'completed', text, messageId };
}
