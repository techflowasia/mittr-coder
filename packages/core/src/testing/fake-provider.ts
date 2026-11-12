import type { ChatRequest, LLMChunk, LLMProvider } from '../provider';

export type FakeStep =
	| { text: string }
	| { error: Error }
	/** Wait for the caller to abort, then reject the way `fetch` does. */
	| { waitForAbort: true }
	/** Wait for a promise the test controls. */
	| { pause: Promise<void> };

export function abortError(): Error {
	return new DOMException('The operation was aborted.', 'AbortError');
}

/** Scripted LLMProvider for tests. Records every request it receives. */
export class FakeProvider implements LLMProvider {
	readonly id = 'fake';
	readonly requests: ChatRequest[] = [];

	constructor(private readonly steps: FakeStep[]) {}

	async *stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk> {
		this.requests.push({ ...request, messages: request.messages.map((m) => ({ ...m })) });
		for (const step of this.steps) {
			if (signal.aborted) {
				throw abortError();
			}
			if ('text' in step) {
				yield { type: 'text', text: step.text };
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
		yield { type: 'done' };
	}
}
