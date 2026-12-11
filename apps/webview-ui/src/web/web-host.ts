import type { WebviewToHost } from '@mittr/protocol';
import type { HostApi } from '../host';

export type Connection = 'connecting' | 'connected' | 'reconnecting' | 'refused' | 'locked';

/** Seconds to wait before each retry, in order; the last one repeats. */
export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 10_000];

const DRAFT_KEY = 'mittr.draft';

/** What the web host needs from the browser, so it can be tested without one. */
export interface WebEnv {
	location: { hash: string; pathname: string; search: string };
	history: { replaceState(state: unknown, unused: string, url: string): void };
	fetch: typeof fetch;
	/** Tab-only storage for the draft; may be missing or throw. */
	storage?: Pick<Storage, 'getItem' | 'setItem'>;
	/** Hands a message from the server to the app, as the editor's webview does. */
	deliver(message: unknown): void;
	setTimeout(handler: () => void, ms: number): unknown;
	clearTimeout(handle: unknown): void;
}

export interface WebHost extends HostApi {
	connection(): Connection;
	/** Calls `listener` now and on every change; returns how to stop. */
	onConnection(listener: (state: Connection) => void): () => void;
	/** Opens the stream. */
	start(): void;
	/** Closes the stream and stops retrying. */
	stop(): void;
}

/** The token the address carries (`#token=...`), or undefined. */
export function tokenFrom(hash: string): string | undefined {
	const match = /^#token=([A-Za-z0-9_-]+)$/.exec(hash);
	return match ? match[1] : undefined;
}

/**
 * The page's side of the conversation: the token is read from the address and the address is cleaned at once;
 * the token lives only in this closure. The server's stream is read with `fetch` (so the header can be sent),
 * every `data:` line is handed to the app, and the stream is opened again after it ends.
 */
export function createWebHost(env: WebEnv): WebHost {
	const token = tokenFrom(env.location.hash);
	if (env.location.hash !== '') {
		try {
			env.history.replaceState(null, '', env.location.pathname + env.location.search);
		} catch {
			// the address stays as it is; the token is still only used from memory
		}
	}
	let state: Connection = token === undefined ? 'refused' : 'connecting';
	const listeners = new Set<(state: Connection) => void>();
	const change = (next: Connection) => {
		if (state !== next) {
			state = next;
			listeners.forEach((listener) => listener(next));
		}
	};
	let stopped = false;
	let failures = 0;
	let timer: unknown;
	let abort: AbortController | undefined;
	const auth = { Authorization: `Bearer ${token ?? ''}` };

	const retry = () => {
		if (stopped) {
			return;
		}
		change('reconnecting');
		const delay = RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length - 1)];
		failures += 1;
		timer = env.setTimeout(() => void connect(), delay);
	};

	const connect = async () => {
		if (stopped || token === undefined) {
			return;
		}
		abort = new AbortController();
		try {
			const response = await env.fetch('/api/events', { headers: auth, signal: abort.signal });
			if (response.status === 401) {
				return change('refused');
			}
			if (response.status === 429) {
				return change('locked');
			}
			if (response.status !== 200 || !response.body) {
				return retry();
			}
			failures = 0;
			change('connected');
			const reader = response.body.getReader();
			const decoder = new TextDecoder();
			let buffer = '';
			for (;;) {
				const { done, value } = await reader.read();
				if (done) {
					break;
				}
				buffer += decoder.decode(value, { stream: true });
				let at = buffer.indexOf('\n\n');
				while (at !== -1) {
					const block = buffer.slice(0, at);
					buffer = buffer.slice(at + 2);
					for (const line of block.split('\n')) {
						if (line.startsWith('data: ')) {
							try {
								env.deliver(JSON.parse(line.slice(6)));
							} catch {
								// a line that is not JSON is dropped, nothing else
							}
						}
					}
					at = buffer.indexOf('\n\n');
				}
			}
		} catch {
			// the stream failed or was cut: try again below
		}
		retry();
	};

	let memory: string | undefined;
	return {
		features: { attachments: false, mentions: true, skills: true, editorSetup: false, settings: false },
		post(message: WebviewToHost) {
			if (state !== 'connected' || token === undefined) {
				return; // the page is disabled while not connected; a message is never queued
			}
			void env
				.fetch('/api/message', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(message) })
				.then((response) => {
					if (response.status === 401) {
						change('refused');
					} else if (response.status === 429) {
						change('locked');
					}
				})
				.catch(() => undefined);
		},
		getState() {
			try {
				const text = env.storage?.getItem(DRAFT_KEY) ?? memory;
				return text === undefined || text === null ? undefined : (JSON.parse(text) as unknown);
			} catch {
				return memory === undefined ? undefined : (JSON.parse(memory) as unknown);
			}
		},
		setState(value: unknown) {
			// Only the unsent draft is kept, for this tab.
			const draft = (value as { draft?: unknown } | undefined)?.draft;
			memory = JSON.stringify({ draft: typeof draft === 'string' ? draft : '' });
			try {
				env.storage?.setItem(DRAFT_KEY, memory);
			} catch {
				// storage is blocked: the draft stays in memory
			}
		},
		connection: () => state,
		onConnection(listener) {
			listeners.add(listener);
			listener(state);
			return () => void listeners.delete(listener);
		},
		start() {
			stopped = false;
			void connect();
		},
		stop() {
			stopped = true;
			abort?.abort();
			if (timer !== undefined) {
				env.clearTimeout(timer);
			}
		},
	};
}
