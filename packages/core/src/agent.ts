import type { ApprovalDecision, ApprovalRequest, ChatMessage, HistoryMessage, ToolCall } from '@mittr/protocol';
import { condenseContext, tooLongMessage } from './condense';
import { cloneHistory } from './history';
import { defaultIdGenerator, type IdGenerator } from './ids';
import type { ApprovalPort, EventSink } from './ports';
import type { LLMProvider } from './provider';
import { prepareCall, ToolRegistry, type PreparedCall, type ToolOutput } from './tools/tool';

/** Requests to the provider allowed for one user message before the turn is stopped. */
export const DEFAULT_MAX_STEPS = 25;

/** A usable step limit: a whole number of at least 1. Anything else gives the default. */
export function normalizeMaxSteps(value: unknown): number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : DEFAULT_MAX_STEPS;
}

export interface RunChatTurnOptions {
	provider: LLMProvider;
	model: string;
	/** Passed to the provider unchanged. The core never adds a system prompt of its own. */
	system?: string;
	/** Full conversation to send, ending with the new user message. */
	messages: HistoryMessage[];
	events: EventSink;
	signal: AbortSignal;
	newId?: IdGenerator;
	/** Tools the assistant may use. Without any, the turn is a single text-only reply. */
	tools?: ToolRegistry;
	/** See `normalizeMaxSteps`. */
	maxSteps?: number;
	/**
	 * How to ask the user. Without it a call that needs approval is refused and never runs, so a host that
	 * cannot ask can never run something the user has not agreed to.
	 */
	approval?: ApprovalPort;
	/**
	 * The context window in tokens. When set, the conversation is estimated before every request and condensed
	 * (old tool results shortened, then earlier turns summarized) when it passes 75% of it. Without it nothing
	 * is measured or changed.
	 */
	contextWindow?: number;
}

export interface ChatTurnResult {
	outcome: 'completed' | 'cancelled' | 'error' | 'step_limit';
	/** Assistant text of the last step (the full reply when completed). */
	text: string;
	/** Id used for the last assistant message and its deltas. */
	messageId: string;
	/**
	 * What the turn added to the conversation, in order, not counting the user message that started it:
	 * assistant messages (with their tool calls) and tool results. Empty when nothing in the turn completed.
	 */
	newMessages: HistoryMessage[];
	/**
	 * Only when the conversation was condensed during the turn: the whole conversation as it stands at the end,
	 * including the user message that started the turn and `newMessages`. It replaces the caller's history.
	 */
	history?: HistoryMessage[];
}

const CANCELLED_TEXT = 'Cancelled.';
const cancelledOutput = (): ToolOutput => ({ ok: false, text: CANCELLED_TEXT, code: 'cancelled' });

/**
 * Runs one prepared call, asking the user first when it needs approval. Nothing runs before the answer; a
 * rejection, a failure to ask, a missing way to ask, and a cancel all end the call without running it.
 */
async function runWithApproval(
	prepared: PreparedCall,
	call: ToolCall,
	approval: ApprovalPort | undefined,
	newId: IdGenerator,
	signal: AbortSignal
): Promise<ToolOutput> {
	const need = prepared.approval;
	if (!need) {
		return prepared.run({ signal });
	}
	if (!approval) {
		return { ok: false, code: 'refused', text: need.refusal };
	}
	// The check sees the real state of the workspace and may end the call, so the user is only ever asked about
	// a change that can happen. It runs only when someone can be asked: with nobody to ask, nothing is read.
	let shown = need;
	if (prepared.review) {
		const reviewed = await prepared.review({ signal });
		if (!reviewed.ok) {
			return reviewed.output;
		}
		shown = reviewed.approval;
	}
	const request: ApprovalRequest = {
		id: newId(),
		callId: call.id,
		kind: shown.kind,
		risk: prepared.risk ?? 'read',
		summary: shown.summary,
		...(shown.path ? { path: shown.path } : {}),
		...(shown.change ? { change: shown.change } : {}),
		...(shown.diff ? { diff: shown.diff } : {}),
		...(shown.command ? { command: shown.command } : {}),
		...(shown.mcp ? { mcp: shown.mcp } : {}),
		...(shown.skill ? { skill: shown.skill } : {}),
	};
	// The wait races the cancel, so a host that never answers cannot hold the turn.
	let onAbort: (() => void) | undefined;
	const aborted = new Promise<'aborted'>((resolve) => {
		onAbort = () => resolve('aborted');
		signal.addEventListener('abort', onAbort, { once: true });
	});
	let decision: ApprovalDecision | 'aborted';
	try {
		const pending = approval.request(request, signal);
		pending.catch(() => undefined);
		decision = await Promise.race([pending, aborted]);
	} catch (error) {
		if (signal.aborted) {
			return cancelledOutput();
		}
		const message = error instanceof Error ? error.message : String(error);
		return { ok: false, text: `Could not ask the user, so ${need.summary} was not done: ${message}` };
	} finally {
		if (onAbort) {
			signal.removeEventListener('abort', onAbort);
		}
	}
	if (decision === 'aborted' || signal.aborted) {
		return cancelledOutput();
	}
	if (decision === 'reject') {
		return { ok: false, code: 'declined', text: `The user did not allow this: ${need.summary}.` };
	}
	return prepared.run({ signal, approved: true });
}

/**
 * Runs one turn: streams the provider's reply to `events`, and while the assistant asks for tools runs them one
 * at a time and sends the results back, until it answers without a tool, the step limit is reached, the caller
 * cancels, or the provider fails. Always ends with exactly one `done` event. Never throws for provider failures
 * or cancellation; they are reported as events and in the result. With no tools it is one text-only reply.
 */
export async function runChatTurn(options: RunChatTurnOptions): Promise<ChatTurnResult> {
	const { provider, model, system, events, signal } = options;
	const newId = options.newId ?? defaultIdGenerator;
	const registry = options.tools ?? new ToolRegistry();
	const definitions = registry.size > 0 ? registry.definitions() : undefined;
	const maxSteps = normalizeMaxSteps(options.maxSteps);

	const conversation: HistoryMessage[] = cloneHistory(options.messages);
	const added: HistoryMessage[] = [];
	const record = (message: HistoryMessage): void => {
		conversation.push(message);
		added.push(message);
	};

	let step = 0;
	let lastText = '';
	let lastId = '';
	let condensed = false;
	/** Adds the rewritten conversation to a result when condensing changed it during this turn. */
	const finish = (result: ChatTurnResult): ChatTurnResult => (condensed ? { ...result, history: cloneHistory(conversation) } : result);

	for (;;) {
		step += 1;

		// Keep the conversation inside the window before every request: tool results grow it between requests.
		if (options.contextWindow !== undefined) {
			const outcome = await condenseContext({
				provider,
				model,
				...(system === undefined ? {} : { system }),
				...(definitions ? { tools: definitions } : {}),
				messages: conversation,
				window: options.contextWindow,
				signal,
				newId,
			});
			if (outcome.kind === 'cancelled') {
				events.emit({ type: 'done', reason: 'cancelled' });
				return finish({ outcome: 'cancelled', text: lastText, messageId: lastId, newMessages: added });
			}
			if (outcome.kind === 'condensed' || (outcome.kind === 'too_long' && outcome.messages)) {
				conversation.splice(0, conversation.length, ...(outcome.messages ?? []));
				condensed = true;
				if (outcome.report) {
					events.emit({ type: 'context_condensed', report: outcome.report });
				}
			}
			if (outcome.kind === 'too_long') {
				events.emit({ type: 'error', message: tooLongMessage(outcome.estimate, options.contextWindow) });
				events.emit({ type: 'done', reason: 'error' });
				return finish({ outcome: 'error', text: lastText, messageId: lastId, newMessages: added });
			}
		}

		const messageId = newId();
		let text = '';
		const calls: ToolCall[] = [];
		let finished = false;
		let truncated = false;
		let failure: string | undefined;

		try {
			const request = {
				model,
				...(system === undefined ? {} : { system }),
				messages: conversation,
				...(definitions ? { tools: definitions } : {}),
			};
			for await (const chunk of provider.stream(request, signal)) {
				if (signal.aborted) {
					break;
				}
				if (chunk.type === 'text') {
					if (chunk.text.length > 0) {
						text += chunk.text;
						events.emit({ type: 'message_delta', messageId, text: chunk.text });
					}
				} else if (chunk.type === 'tool_call') {
					calls.push(chunk.call);
				} else {
					finished = true;
					truncated = chunk.truncated === true;
					break;
				}
			}
		} catch (error) {
			if (!signal.aborted) {
				failure = error instanceof Error ? error.message : String(error);
			}
		}
		lastText = text;
		lastId = messageId;
		const assistant = (): ChatMessage => ({ id: messageId, role: 'assistant', content: text });

		if (failure !== undefined) {
			// Calls that arrived before the failure were never run, so only the text is kept.
			if (text.length > 0) {
				record(assistant());
			}
			events.emit({ type: 'error', message: failure });
			events.emit({ type: 'done', reason: 'error' });
			return finish({ outcome: 'error', text, messageId, newMessages: added });
		}

		if (!finished && signal.aborted) {
			if (text.length > 0) {
				record(assistant());
				events.emit({ type: 'message_done', message: assistant() });
			}
			events.emit({ type: 'done', reason: 'cancelled' });
			return finish({ outcome: 'cancelled', text, messageId, newMessages: added });
		}

		if (calls.length === 0) {
			events.emit({ type: 'message_done', message: assistant() });
			if (text.length > 0) {
				record(assistant());
			}
			// A reply cut at the model's output limit still completes; the flag lets the host say so.
			events.emit({ type: 'done', reason: 'completed', ...(truncated ? { truncated: true as const } : {}) });
			return finish({ outcome: 'completed', text, messageId, newMessages: added });
		}

		// The assistant asked for tools: keep its message together with the calls, then answer every call.
		record({ ...assistant(), toolCalls: calls });
		if (text.length > 0) {
			events.emit({ type: 'message_done', message: assistant() });
		}
		for (const call of calls) {
			const prepared = prepareCall(registry, call);
			events.emit({ type: 'tool_call', call, summary: prepared.summary });
			const output = signal.aborted ? cancelledOutput() : await runWithApproval(prepared, call, options.approval, newId, signal);
			record({ id: newId(), role: 'tool', callId: call.id, ok: output.ok, content: output.text });
			events.emit({
				type: 'tool_result',
				result: {
					callId: call.id,
					ok: output.ok,
					output: output.text,
					...(output.code ? { code: output.code } : {}),
					...(output.reason ? { reason: output.reason } : {}),
				},
			});
		}

		if (signal.aborted) {
			events.emit({ type: 'done', reason: 'cancelled' });
			return finish({ outcome: 'cancelled', text: lastText, messageId: lastId, newMessages: added });
		}
		if (step >= maxSteps) {
			events.emit({ type: 'done', reason: 'step_limit' });
			return finish({ outcome: 'step_limit', text: lastText, messageId: lastId, newMessages: added });
		}
	}
}
