import { ProviderError, type FetchFn } from '@mittr/core';
import { MITTR_ORIGINS, type MittrEnvironment } from './mittr-environment';
import { mittrFetch } from './mittr-fetch';
import type { BrowserPort, ClockPort, CryptoPort, LockPort, SecretsPort } from './ports';

/** The one secret that holds the session. Both tokens, the expiry and the name live here and nowhere else. */
export const MITTR_SESSION_SECRET = 'mittr-coder.mittr.session';

/** `ProviderError.code` for "nobody is signed in" and "the sign-in ended", so the host can show the Sign in prompt. */
export const MITTR_SIGN_IN_REQUIRED = 'mittr_sign_in_required';

export const SIGN_IN_TIMEOUT_MS = 10 * 60_000;
export const REFRESH_MARGIN_MS = 60_000;
export const LOCK_TIMEOUT_MS = 30_000;
/** Longer than a refresh can take (its request is cut off after REQUEST_TIMEOUT_MS), so a live window keeps its lock. */
export const LOCK_STALE_MS = 60_000;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_CODE_LENGTH = 2048;

export interface MittrSessionDeps {
	client: string;
	secrets: SecretsPort;
	fetch: FetchFn;
	clock: ClockPort;
	crypto: CryptoPort;
	lock: LockPort;
	browser: BrowserPort;
	/** Read when it is needed, so a change in settings applies to the next call. */
	environment: () => MittrEnvironment;
	/** `<editor scheme>://<publisher>.<name>/auth/callback`. Must be on the Mittr server's allowlist. */
	redirectUri: () => string;
	/** Called after this window signs in, signs out, or finds its session ended. Never receives token material. */
	onChange?: () => void;
	/** Diagnostics for a sign-in that did not finish. Never receives a code, a verifier, a token or a response body. */
	log?: (message: string) => void;
}

export type SignInStart = { ok: true } | { ok: false; message: string };

export type SignInOutcome =
	| { kind: 'signed_in'; displayName: string }
	/** Nothing to do: no sign-in was started here, or the callback had no usable code. Nothing changed. */
	| { kind: 'ignored' }
	| { kind: 'expired'; message: string }
	| { kind: 'failed'; message: string };

/** What the UI may know. Never a token, part of one, or a hash of one. */
export interface MittrSessionStatus {
	signedIn: boolean;
	displayName?: string;
}

interface Stored {
	id?: string;
	accessToken: string;
	refreshToken: string;
	/** Epoch milliseconds. */
	expiresAt: number;
	displayName: string;
	/** The environment the tokens belong to. They are never used for another one. */
	environment: MittrEnvironment;
}

interface PendingSignIn {
	verifier: string;
	createdAt: number;
	redirectUri: string;
	environment: MittrEnvironment;
}

/** The server's error code (`desktop_code_invalid`, ...) from a failed reply, or undefined. Only a short snake_case word is kept. */
function errorCodeOf(json: unknown): string | undefined {
	if (typeof json !== 'object' || json === null) {
		return undefined;
	}
	const body = json as Record<string, unknown>;
	const nested = typeof body.error === 'object' && body.error !== null ? (body.error as Record<string, unknown>).code : undefined;
	const code = [body.message, nested].find((value): value is string => typeof value === 'string' && /^[a-z][a-z0-9_]{0,63}$/.test(value));
	return code;
}

function signInRequired(): ProviderError {
	return new ProviderError('authentication', 'Sign in to Mittr to use this model.', {
		status: 401,
		code: MITTR_SIGN_IN_REQUIRED,
	});
}

function parseTokens(json: unknown): { accessToken: string; refreshToken: string; expiresAt: number; displayName?: string } | undefined {
	if (typeof json !== 'object' || json === null) {
		return undefined;
	}
	const body = json as Record<string, unknown>;
	const { accessToken, refreshToken, expiresAt } = body;
	if (typeof accessToken !== 'string' || !accessToken || typeof refreshToken !== 'string' || !refreshToken) {
		return undefined;
	}
	if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) {
		return undefined;
	}
	const subject = typeof body.subject === 'object' && body.subject !== null ? (body.subject as Record<string, unknown>) : undefined;
	const name = typeof subject?.displayName === 'string' ? subject.displayName.trim().slice(0, 200) : '';
	return { accessToken, refreshToken, expiresAt, displayName: name || undefined };
}

/**
 * The Mittr sign-in and its session. It uses ports only. The session is kept in secret storage and read from there
 * every time, never cached, so a change made by another window is seen at once. Only the verifier of a sign-in that
 * has started is held in memory.
 */
export class MittrSession {
	private pending: PendingSignIn | undefined;
	private refreshing: Promise<Stored> | undefined;

	constructor(private readonly deps: MittrSessionDeps) {}

	/** Bind requests to the environment used to construct their URL, even across retries. */
	apiFetch(environment: MittrEnvironment, transport = this.deps.fetch): FetchFn {
		return mittrFetch(MITTR_ORIGINS[environment], this.deps.client, transport);
	}

	/** Opens the browser at the Mittr sign-in. A newer attempt replaces an older one: only it can be completed. */
	async startSignIn(): Promise<SignInStart> {
		const environment = this.deps.environment();
		const verifier = this.deps.crypto.randomHex(32);
		const challenge = this.deps.crypto.sha256Base64Url(verifier);
		const attempt: PendingSignIn = {
			verifier,
			createdAt: this.deps.clock.now(),
			redirectUri: this.deps.redirectUri(),
			environment,
		};
		this.pending = attempt;
		const url = new URL('/auth/desktop/start', MITTR_ORIGINS[environment]);
		url.searchParams.set('code_challenge', challenge);
		url.searchParams.set('redirect_uri', attempt.redirectUri);
		this.deps.log?.(`sign-in: starting on ${environment} (redirect_uri ${attempt.redirectUri})`);
		let opened = false;
		try {
			opened = await this.deps.browser.open(url.toString());
		} catch {
			opened = false;
		}
		if (!opened) {
			if (this.pending === attempt) {
				this.pending = undefined;
			}
			this.deps.log?.(`sign-in: could not open browser for ${environment} (redirect_uri ${attempt.redirectUri})`);
			return { ok: false, message: 'Could not open the browser to sign in to Mittr.' };
		}
		return { ok: true };
	}

	/**
	 * Finishes a sign-in from the `code` the browser brought back. A callback that does not belong to a sign-in started
	 * in this window changes nothing. The pending attempt is used up before the code is sent, so a code is sent once.
	 */
	async completeSignIn(code: string | undefined): Promise<SignInOutcome> {
		const log = (message: string): void => this.deps.log?.(`sign-in: ${message}`);
		const attempt = this.pending;
		if (!attempt) {
			log('callback ignored: no sign-in was started in this window (another window, or the window was reloaded)');
			return { kind: 'ignored' };
		}
		if (this.deps.clock.now() - attempt.createdAt > SIGN_IN_TIMEOUT_MS) {
			this.pending = undefined;
			log('callback ignored: the sign-in took longer than ten minutes');
			return { kind: 'expired', message: 'The Mittr sign-in took too long. Start it again.' };
		}
		if (!code || code.length > MAX_CODE_LENGTH) {
			log(`callback ignored: ${code ? 'the code is too long' : 'the callback has no usable code'}`);
			return { kind: 'ignored' };
		}
		this.pending = undefined;
		const failed: SignInOutcome = { kind: 'failed', message: 'Mittr sign-in failed. Try again.' };
		const endpoint = `${MITTR_ORIGINS[attempt.environment]}/auth/desktop/exchange`;
		let response: Response;
		try {
			response = await this.apiFetch(attempt.environment)(endpoint, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ code, code_verifier: attempt.verifier, redirect_uri: attempt.redirectUri }),
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			});
		} catch (error) {
			log(`exchange failed: could not reach ${endpoint} (${error instanceof Error ? error.name : 'unknown error'})`);
			return { kind: 'failed', message: 'Could not reach Mittr to sign in. Check the connection and try again.' };
		}
		if (!response.ok) {
			const serverCode = errorCodeOf(await response.json().catch(() => undefined));
			log(`exchange failed: ${endpoint} answered ${response.status}${serverCode ? ` ${serverCode}` : ''} (redirect_uri ${attempt.redirectUri})`);
			return failed;
		}
		const body: unknown = await response.json().catch(() => undefined);
		const tokens = parseTokens(body);
		if (!tokens) {
			const keys = typeof body === 'object' && body !== null ? Object.keys(body).slice(0, 20).join(', ') : typeof body;
			log(`exchange failed: ${endpoint} answered ${response.status} but the reply was not the expected shape (fields: ${keys || 'none'})`);
			return failed;
		}
		const stored: Stored = {
			id: this.deps.crypto.randomHex(32),
			accessToken: tokens.accessToken,
			refreshToken: tokens.refreshToken,
			expiresAt: tokens.expiresAt,
			displayName: tokens.displayName ?? 'Mittr user',
			environment: attempt.environment,
		};
		await this.write(stored);
		this.deps.onChange?.();
		log(`signed in on ${attempt.environment}`);
		return { kind: 'signed_in', displayName: stored.displayName };
	}

	/** Removes the stored session. Does nothing else, and tells the caller so it can drop what it holds for it. */
	async signOut(): Promise<void> {
		this.pending = undefined;
		await this.deps.secrets.delete(MITTR_SESSION_SECRET);
		this.deps.onChange?.();
	}

	/** Local cache identity; undefined for legacy sessions, null when signed out. Never sent to the UI. */
	async cacheIdentity(): Promise<string | null | undefined> {
		const stored = await this.read();
		return stored ? stored.id : null;
	}

	async status(): Promise<MittrSessionStatus> {
		const stored = await this.read();
		return stored ? { signedIn: true, displayName: stored.displayName } : { signedIn: false };
	}

	/**
	 * The access token to send now. If less than a minute remains it is refreshed first. Throws a `ProviderError` with
	 * the code `mittr_sign_in_required` when nobody is signed in (or the session is for another environment), and a
	 * network error when the refresh could not reach Mittr; in that case the session is kept.
	 */
	async accessToken(): Promise<string> {
		const held = await this.read();
		if (!held) {
			throw signInRequired();
		}
		if (!this.nearExpiry(held)) {
			return held.accessToken;
		}
		return (await this.refresh(held, false)).accessToken;
	}

	/**
	 * For the adapter's 401 handler. `rejected` is the token Mittr refused. If the stored token is already a different
	 * one, another request or window renewed it and nothing more is done. Returns whether the request may be sent again;
	 * false means the sign-in has ended.
	 */
	async renewAfterRejection(rejected: string | undefined): Promise<boolean> {
		const held = await this.read();
		if (!held) {
			return false;
		}
		if (rejected !== undefined && held.accessToken !== rejected) {
			return true;
		}
		try {
			await this.refresh(held, true);
			return true;
		} catch (error) {
			if (error instanceof ProviderError && error.code === MITTR_SIGN_IN_REQUIRED) {
				return false;
			}
			throw error;
		}
	}

	private nearExpiry(stored: Stored): boolean {
		return stored.expiresAt - this.deps.clock.now() < REFRESH_MARGIN_MS;
	}

	/** One refresh at a time in this window; every caller that arrives meanwhile shares its result. */
	private refresh(held: Stored, force: boolean): Promise<Stored> {
		this.refreshing ??= this.refreshUnderLock(held, force).finally(() => {
			this.refreshing = undefined;
		});
		return this.refreshing;
	}

	private async refreshUnderLock(held: Stored, force: boolean): Promise<Stored> {
		let release: (() => Promise<void>) | undefined;
		try {
			release = await this.deps.lock.acquire({ timeoutMs: LOCK_TIMEOUT_MS, staleAfterMs: LOCK_STALE_MS });
		} catch {
			release = undefined;
		}
		try {
			// Read again: another window may have refreshed while this one waited. Its tokens are used as they are.
			const current = await this.read();
			if (!current) {
				throw signInRequired();
			}
			const changed = current.accessToken !== held.accessToken;
			if (!this.nearExpiry(current) && (changed || !force)) {
				return current;
			}
			if (!release) {
				throw new ProviderError('network', 'Another Mittr Coder window is renewing the sign-in. Try again in a moment.');
			}
			return await this.callRefresh(current);
		} finally {
			await release?.().catch(() => undefined);
		}
	}

	private async callRefresh(current: Stored): Promise<Stored> {
		let response: Response;
		try {
			response = await this.apiFetch(current.environment)(`${MITTR_ORIGINS[current.environment]}/auth/desktop/refresh`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ refresh_token: current.refreshToken }),
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			});
		} catch {
			// Not being able to reach Mittr is not a sign-out. The session stays as it is.
			throw new ProviderError('network', 'Could not reach Mittr to renew the sign-in. Check the connection.');
		}
		if (response.status === 401) {
			await this.deps.secrets.delete(MITTR_SESSION_SECRET);
			this.deps.onChange?.();
			throw new ProviderError('authentication', 'Your Mittr sign-in has ended. Sign in again.', {
				status: 401,
				code: MITTR_SIGN_IN_REQUIRED,
			});
		}
		const tokens = response.ok ? parseTokens(await response.json().catch(() => undefined)) : undefined;
		if (!tokens) {
			throw new ProviderError('server', 'Mittr could not renew the sign-in. Try again later.', { status: response.status });
		}
		// The person may have signed out, or signed in again, while the request was running. The tokens that came back
		// belong to the old session then, so they are dropped and not written over what is stored now.
		const now = await this.read();
		if (!now) {
			throw signInRequired();
		}
		if (now.refreshToken !== current.refreshToken) {
			return now;
		}
		const next: Stored = {
			id: current.id,
			accessToken: tokens.accessToken,
			refreshToken: tokens.refreshToken,
			expiresAt: tokens.expiresAt,
			displayName: tokens.displayName ?? current.displayName,
			environment: current.environment,
		};
		await this.write(next);
		return next;
	}

	/** The stored session, or undefined when there is none, it cannot be read, or it belongs to another environment. */
	private async read(): Promise<Stored | undefined> {
		const raw = await this.deps.secrets.get(MITTR_SESSION_SECRET);
		if (!raw) {
			return undefined;
		}
		let json: unknown;
		try {
			json = JSON.parse(raw);
		} catch {
			return undefined;
		}
		const tokens = parseTokens(json);
		const environment = this.deps.environment();
		if (!tokens || (json as { environment?: unknown }).environment !== environment) {
			return undefined;
		}
		return {
			id: typeof (json as { id?: unknown }).id === 'string' && (json as { id: string }).id ? (json as { id: string }).id : undefined,
			accessToken: tokens.accessToken,
			refreshToken: tokens.refreshToken,
			expiresAt: tokens.expiresAt,
			displayName: tokens.displayName ?? 'Mittr user',
			environment,
		};
	}

	private async write(stored: Stored): Promise<void> {
		await this.deps.secrets.set(
			MITTR_SESSION_SECRET,
			JSON.stringify({
				id: stored.id,
				accessToken: stored.accessToken,
				refreshToken: stored.refreshToken,
				expiresAt: stored.expiresAt,
				subject: { displayName: stored.displayName },
				environment: stored.environment,
			})
		);
	}
}
