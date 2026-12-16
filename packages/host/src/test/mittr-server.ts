import type { FetchFn } from '@mittr/core';
import { MITTR_SESSION_SECRET, MittrSession, type MittrSessionDeps } from '../mittr-session';
import type { MittrEnvironment } from '../mittr-environment';
import { FakeBrowser, FakeClock, FakeCrypto, FakeLock, FakeSecrets } from './fakes';

export interface RecordedCall {
	client: string | null;
	url: string;
	path: string;
	method: string;
	authorization: string | undefined;
	body: unknown;
}

export type Reply = { status?: number; json?: unknown; text?: string } | 'network-error';

/**
 * A fake Mittr server behind a `fetch`. Replies are queued per path (the last one repeats). A path with no reply
 * answers 404. Every call is recorded, with the address it went to, so a test can check where a token was sent.
 */
export class FakeMittrServer {
	readonly calls: RecordedCall[] = [];
	private readonly replies = new Map<string, Reply[]>();
	/** Runs while a call is "in flight", before it is answered. */
	onCall: ((call: RecordedCall) => Promise<void> | void) | undefined;

	reply(path: string, ...replies: Reply[]): this {
		this.replies.set(path, replies);
		return this;
	}

	callsTo(path: string): RecordedCall[] {
		return this.calls.filter((call) => call.path === path);
	}

	readonly fetch: FetchFn = async (input, init) => {
		const url = new URL(input);
		const headers = (init?.headers ?? {}) as Record<string, string>;
		const call: RecordedCall = {
			client: new Headers(init?.headers).get('X-Mittr-Client'),
			url: input,
			path: url.pathname,
			method: init?.method ?? 'GET',
			authorization: headers.authorization,
			body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
		};
		this.calls.push(call);
		await this.onCall?.(call);
		const queue = this.replies.get(url.pathname);
		if (!queue || queue.length === 0) {
			return new Response('{}', { status: 404 });
		}
		const reply = queue.length > 1 ? queue.shift()! : queue[0];
		if (reply === 'network-error') {
			throw new TypeError('fetch failed');
		}
		return new Response(reply.text ?? JSON.stringify(reply.json ?? {}), { status: reply.status ?? 200 });
	};
}

/** What the server answers to a sign-in or a refresh. `expiresIn` is counted from `clock`. */
export function tokenReply(
	clock: FakeClock,
	tokens: { access: string; refresh: string; expiresIn?: number; name?: string }
): Reply {
	return {
		json: {
			accessToken: tokens.access,
			refreshToken: tokens.refresh,
			expiresAt: clock.now() + (tokens.expiresIn ?? 3_600_000),
			subject: { userId: 'usr_1', displayName: tokens.name ?? 'Somchai' },
		},
	};
}

export const REDIRECT = 'vscode://acme.mittr-coder/auth/callback';

/** A session wired to fakes, with the pieces a test needs to look at or change. */
export function makeSession(overrides: Partial<MittrSessionDeps> = {}) {
	const secrets = new FakeSecrets();
	const clock = new FakeClock();
	const crypto = new FakeCrypto();
	const lock = new FakeLock();
	const browser = new FakeBrowser();
	const server = new FakeMittrServer();
	const state = { environment: 'dev' as MittrEnvironment, changes: 0 };
	const session = new MittrSession({
		client: 'mittr-coder/1.2.3',
		secrets,
		fetch: server.fetch,
		clock,
		crypto,
		lock,
		browser,
		environment: () => state.environment,
		redirectUri: () => REDIRECT,
		onChange: () => {
			state.changes++;
		},
		...overrides,
	});
	return { session, secrets, clock, crypto, lock, browser, server, state };
}

/** Puts a session straight into secret storage, as another window or an earlier run would have. */
export function storeSession(
	secrets: FakeSecrets,
	tokens: { access: string; refresh: string; expiresAt: number; name?: string; environment?: MittrEnvironment }
): void {
	secrets.store.set(
		MITTR_SESSION_SECRET,
		JSON.stringify({
			accessToken: tokens.access,
			refreshToken: tokens.refresh,
			expiresAt: tokens.expiresAt,
			subject: { displayName: tokens.name ?? 'Somchai' },
			environment: tokens.environment ?? 'dev',
		})
	);
}
