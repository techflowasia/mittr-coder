import type { ChatRequest, LLMChunk, LLMProvider } from '../provider';
import { toolHistoryProblem } from './history-check';

export type FakeStep =
	| { text: string }
	/** A complete tool call. `id` defaults to `call-<n>` in order of appearance across the provider's lifetime. */
	| { toolCall: { name: string; input?: unknown; id?: string } }
	| { error: Error }
	/** The reply ends at the model's output limit: the closing `done` is marked `truncated`. */
	| { truncated: true }
	/** Wait for the caller to abort, then reject the way `fetch` does. */
	| { waitForAbort: true }
	/** Wait for a promise the test controls. */
	| { pause: Promise<void> };

export function abortError(): Error {
	return new DOMException('The operation was aborted.', 'AbortError');
}

/**
 * Scripted LLMProvider for tests. Records every request it receives.
 * Pass one list of steps to answer every request the same way, or a list of lists to answer the
 * first request with the first list, the second with the second, and so on (running out is an error).
 * Like a real vendor it rejects a history where a tool call has no result, so tests catch broken histories.
 */
export class FakeProvider implements LLMProvider {
	readonly id = 'fake';
	readonly requests: ChatRequest[] = [];
	private readonly replies: FakeStep[][];
	private readonly repeat: boolean;
	private callCount = 0;

	constructor(steps: FakeStep[] | FakeStep[][]) {
		this.repeat = !Array.isArray(steps[0]);
		this.replies = this.repeat ? [steps as FakeStep[]] : (steps as FakeStep[][]);
	}

	async *stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk> {
		this.requests.push({
			...request,
			messages: request.messages.map((m) => ({ ...m })),
			...(request.tools ? { tools: request.tools.map((t) => ({ ...t })) } : {}),
		});
		const problem = toolHistoryProblem(request.messages);
		if (problem) {
			throw new Error(`FakeProvider rejected the request: ${problem}`);
		}
		const reply = this.repeat ? this.replies[0] : this.replies[this.requests.length - 1];
		if (!reply) {
			throw new Error(`FakeProvider has no scripted reply for request ${this.requests.length}.`);
		}
		let truncated = false;
		for (const step of reply) {
			if (signal.aborted) {
				throw abortError();
			}
			if ('truncated' in step) {
				truncated = true;
			} else if ('text' in step) {
				yield { type: 'text', text: step.text };
			} else if ('toolCall' in step) {
				this.callCount += 1;
				yield {
					type: 'tool_call',
					call: { id: step.toolCall.id ?? `call-${this.callCount}`, name: step.toolCall.name, input: step.toolCall.input },
				};
			} else if ('error' in step) {
				throw step.error;
			} else if ('pause' in step) {
				await step.pause;
			} else {
				await new Promise<void>((resolve) => {
					if (signal.aborted) {
						resolve();
					} else {
						signal.addEventListener('abort', () => resolve(), { once: true });
					}
				});
				throw abortError();
			}
		}
		yield truncated ? { type: 'done', truncated: true } : { type: 'done' };
	}
}
