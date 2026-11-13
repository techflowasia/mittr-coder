import type { FetchFn } from '../fetch';
import { abortError } from './fake-provider';

export interface MockFetchOptions {
	status?: number;
	headers?: Record<string, string>;
	/** Keep the body open after the last chunk until the request is aborted. */
	hang?: boolean;
}

export interface RecordedCall {
	url: string;
	init: RequestInit;
	headers: Record<string, string>;
	body: unknown;
}

export interface MockFetch {
	fetch: FetchFn;
	calls: RecordedCall[];
}

/** Builds a fetch that answers with a body streaming the given chunks (strings are UTF-8 encoded). */
export function mockFetch(chunks: Array<string | Uint8Array>, options: MockFetchOptions = {}): MockFetch {
	const calls: RecordedCall[] = [];
	const encoder = new TextEncoder();

	const fetchFn: FetchFn = async (url, init = {}) => {
		const headers = Object.fromEntries(
			Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v])
		);
		let body: unknown = init.body;
		if (typeof init.body === 'string') {
			try {
				body = JSON.parse(init.body);
			} catch {
				body = init.body;
			}
		}
		calls.push({ url, init, headers, body });

		const signal = init.signal ?? undefined;
		if (signal?.aborted) {
			throw abortError();
		}

		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				for (const chunk of chunks) {
					controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
				}
				if (options.hang) {
					signal?.addEventListener('abort', () => controller.error(abortError()), { once: true });
				} else {
					controller.close();
				}
			},
		});
		return new Response(stream, { status: options.status ?? 200, headers: options.headers });
	};

	return { fetch: fetchFn, calls };
}

/** A fetch that rejects the way it does when the network is unreachable. */
export function mockFetchNetworkError(message = 'fetch failed'): MockFetch {
	const calls: RecordedCall[] = [];
	const fetchFn: FetchFn = async (url, init = {}) => {
		calls.push({ url, init, headers: {}, body: init.body });
		throw new TypeError(message);
	};
	return { fetch: fetchFn, calls };
}
