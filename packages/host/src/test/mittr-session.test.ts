import * as assert from 'assert';
import { ProviderError } from '@mittr/core';
import { mockFetch } from '@mittr/core/testing';
import {
	DEFAULT_MITTR_ENVIRONMENT,
	MITTR_ENVIRONMENTS,
	MITTR_ORIGINS,
	mittrGatewayUrl,
	parseMittrEnvironment,
} from '../mittr-environment';
import {
	LOCK_STALE_MS,
	LOCK_TIMEOUT_MS,
	MITTR_SESSION_SECRET,
	MITTR_SIGN_IN_REQUIRED,
	REFRESH_MARGIN_MS,
	SIGN_IN_TIMEOUT_MS,
} from '../mittr-session';
import { KeyStore } from '../keys';
import { resolveProvider } from '../provider-factory';
import { FakeSecrets, FakeSettings } from './fakes';
import { REDIRECT, makeSession, storeSession, tokenReply } from './mittr-server';

const DEV = 'https://api-dev.mittr.asia';

/** Starts a sign-in and returns the challenge the browser address carried. */
async function start(ctx: ReturnType<typeof makeSession>): Promise<URL> {
	const result = await ctx.session.startSignIn();
	assert.deepStrictEqual(result, { ok: true });
	return new URL(ctx.browser.opened[ctx.browser.opened.length - 1]);
}

async function signedIn() {
	const ctx = makeSession();
	ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'access-1', refresh: 'refresh-1' }));
	await start(ctx);
	const outcome = await ctx.session.completeSignIn('one-time-code');
	assert.strictEqual(outcome.kind, 'signed_in');
	ctx.server.calls.length = 0;
	ctx.state.changes = 0;
	return ctx;
}

async function rejectsWith(promise: Promise<unknown>, check: (error: ProviderError) => void): Promise<void> {
	try {
		await promise;
	} catch (error) {
		assert.ok(error instanceof ProviderError, `expected a ProviderError, got ${String(error)}`);
		check(error);
		return;
	}
	assert.fail('expected a failure');
}

suite('Mittr sign-in', () => {
	test('session identity survives rotation and changes on a new sign-in', async () => {
		const ctx = await signedIn();
		const identity = await ctx.session.cacheIdentity();
		assert.ok(identity);
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'rotated', refresh: 'rotated-refresh' }));
		assert.strictEqual(await ctx.session.renewAfterRejection('access-1'), true);
		assert.strictEqual(await ctx.session.cacheIdentity(), identity);
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'next', refresh: 'next-refresh' }));
		await start(ctx);
		await ctx.session.completeSignIn('next-code');
		assert.notStrictEqual(await ctx.session.cacheIdentity(), identity);
	});

	test('legacy sessions remain readable without a cache identity', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'legacy', refresh: 'legacy-refresh', expiresAt: ctx.clock.now() + 3_600_000 });
		assert.strictEqual(await ctx.session.cacheIdentity(), undefined);
		assert.strictEqual(await ctx.session.accessToken(), 'legacy');
		await ctx.session.signOut();
		assert.strictEqual(await ctx.session.cacheIdentity(), null);
	});
	test('sign-in opens the browser at the chosen environment with an S256 challenge and the redirect address', async () => {
		const ctx = makeSession();
		const url = await start(ctx);
		assert.strictEqual(url.origin + url.pathname, `${DEV}/auth/desktop/start`);
		assert.strictEqual(url.searchParams.get('redirect_uri'), REDIRECT);
		const verifier = ctx.crypto.verifiers[0];
		assert.strictEqual(url.searchParams.get('code_challenge'), ctx.crypto.sha256Base64Url(verifier));
		assert.ok(!url.toString().includes(verifier), 'the verifier never leaves in the address');
		assert.strictEqual(verifier.length, 64, 'the verifier is 32 random bytes as hex');
	});

	test('a browser that cannot be opened is reported and no sign-in is left pending', async () => {
		const ctx = makeSession();
		ctx.browser.result = false;
		const result = await ctx.session.startSignIn();
		assert.strictEqual(result.ok, false);
		assert.deepStrictEqual(await ctx.session.completeSignIn('late-code'), { kind: 'ignored' });
		assert.strictEqual(ctx.server.calls.length, 0);
	});

	test('success: the code and the matching verifier are exchanged and the session goes to secret storage', async () => {
		const ctx = makeSession();
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'access-1', refresh: 'refresh-1', name: 'Somchai J.' }));
		await start(ctx);
		const outcome = await ctx.session.completeSignIn('one-time-code');
		assert.deepStrictEqual(outcome, { kind: 'signed_in', displayName: 'Somchai J.' });
		const [call] = ctx.server.callsTo('/auth/desktop/exchange');
		assert.strictEqual(call.url, `${DEV}/auth/desktop/exchange`);
		assert.strictEqual(call.client, 'mittr-coder/1.2.3');
		assert.deepStrictEqual(call.body, { code: 'one-time-code', code_verifier: ctx.crypto.verifiers[0], redirect_uri: REDIRECT });
		const stored = JSON.parse(ctx.secrets.store.get(MITTR_SESSION_SECRET) ?? '{}');
		assert.strictEqual(stored.accessToken, 'access-1');
		assert.strictEqual(stored.refreshToken, 'refresh-1');
		assert.strictEqual(ctx.state.changes, 1);
		assert.strictEqual(ctx.secrets.store.size, 1, 'nothing else is stored');
	});

	test('a callback after ten minutes is ignored, nothing is exchanged, and the user is told to start again', async () => {
		const ctx = makeSession();
		await start(ctx);
		ctx.clock.advance(SIGN_IN_TIMEOUT_MS + 1);
		const outcome = await ctx.session.completeSignIn('late-code');
		assert.strictEqual(outcome.kind, 'expired');
		assert.match((outcome as { message: string }).message, /again/i);
		assert.strictEqual(ctx.server.calls.length, 0);
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.deepStrictEqual(await ctx.session.completeSignIn('late-code'), { kind: 'ignored' }, 'the attempt is gone');
	});

	test('a callback just inside ten minutes is accepted', async () => {
		const ctx = makeSession();
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		await start(ctx);
		ctx.clock.advance(SIGN_IN_TIMEOUT_MS);
		assert.strictEqual((await ctx.session.completeSignIn('code')).kind, 'signed_in');
	});

	test('a callback with no code changes nothing, and the sign-in can still be completed', async () => {
		const ctx = makeSession();
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		await start(ctx);
		assert.deepStrictEqual(await ctx.session.completeSignIn(undefined), { kind: 'ignored' });
		assert.deepStrictEqual(await ctx.session.completeSignIn(''), { kind: 'ignored' });
		assert.deepStrictEqual(await ctx.session.completeSignIn('x'.repeat(5000)), { kind: 'ignored' });
		assert.strictEqual(ctx.server.calls.length, 0);
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.strictEqual((await ctx.session.completeSignIn('real-code')).kind, 'signed_in');
	});

	test('a callback when no sign-in was started in this window changes nothing', async () => {
		const ctx = makeSession();
		assert.deepStrictEqual(await ctx.session.completeSignIn('code-from-elsewhere'), { kind: 'ignored' });
		assert.strictEqual(ctx.server.calls.length, 0);
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.strictEqual(ctx.state.changes, 0);
	});

	test('a rejected exchange tells the user, stores nothing, and never sends the same code again', async () => {
		const ctx = makeSession();
		ctx.server.reply('/auth/desktop/exchange', { status: 400, json: { error: { code: 'desktop_code_invalid' } } });
		await start(ctx);
		const outcome = await ctx.session.completeSignIn('spent-code');
		assert.strictEqual(outcome.kind, 'failed');
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.deepStrictEqual(await ctx.session.completeSignIn('spent-code'), { kind: 'ignored' });
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/exchange').length, 1);
	});

	test('an exchange that cannot reach Mittr, or answers nonsense, fails without storing a session', async () => {
		const unreachable = makeSession();
		unreachable.server.reply('/auth/desktop/exchange', 'network-error');
		await start(unreachable);
		assert.strictEqual((await unreachable.session.completeSignIn('c')).kind, 'failed');
		assert.strictEqual(unreachable.secrets.store.size, 0);

		for (const json of [{}, { accessToken: 'a' }, { accessToken: 'a', refreshToken: 'r', expiresAt: 'soon' }]) {
			const ctx = makeSession();
			ctx.server.reply('/auth/desktop/exchange', { json });
			await start(ctx);
			assert.strictEqual((await ctx.session.completeSignIn('c')).kind, 'failed', JSON.stringify(json));
			assert.strictEqual(ctx.secrets.store.size, 0);
		}
	});

	test('a failed exchange is logged with the status and the server code, and the log never holds a code, verifier or token', async () => {
		const logs: string[] = [];
		const ctx = makeSession({ log: (message) => logs.push(message) });
		ctx.server.reply('/auth/desktop/exchange', { status: 401, json: { message: 'desktop_code_invalid', error: 'Unauthorized', statusCode: 401 } });
		await start(ctx);
		await ctx.session.completeSignIn('secret-code');
		assert.ok(logs.some((line) => line.includes('401') && line.includes('desktop_code_invalid')), logs.join('\n'));
		for (const line of logs) {
			assert.ok(!line.includes('secret-code') && !line.includes(ctx.crypto.verifiers[0]), line);
		}

		const shape: string[] = [];
		const odd = makeSession({ log: (message) => shape.push(message) });
		odd.server.reply('/auth/desktop/exchange', { json: { token: 'leaked-value', other: 1 } });
		await start(odd);
		await odd.session.completeSignIn('c');
		assert.ok(shape.some((line) => line.includes('token, other')), shape.join('\n'));
		assert.ok(shape.every((line) => !line.includes('leaked-value')));

		const none: string[] = [];
		const idle = makeSession({ log: (message) => none.push(message) });
		await idle.session.completeSignIn('c');
		assert.ok(none.some((line) => line.includes('no sign-in was started')), none.join('\n'));
	});

	test('starting sign-in logs the environment and redirect_uri (including Antigravity) without leaking verifier or challenge', async () => {
		const logs: string[] = [];
		const antigravityRedirect = 'antigravity://techflowasia.mittr-coder/auth/callback';
		const ctx = makeSession({
			redirectUri: () => antigravityRedirect,
			log: (message) => logs.push(message),
		});
		const url = await start(ctx);
		const verifier = ctx.crypto.verifiers[0];
		const challenge = ctx.crypto.sha256Base64Url(verifier);
		assert.strictEqual(url.searchParams.get('redirect_uri'), antigravityRedirect);
		assert.ok(
			logs.some((line) => line.includes('sign-in: starting on dev') && line.includes(antigravityRedirect)),
			logs.join('\n')
		);
		for (const line of logs) {
			assert.ok(!line.includes(verifier) && !line.includes(challenge), line);
		}
	});

	test('failing to open the browser logs the environment and redirect_uri without leaking verifier or challenge', async () => {
		const logs: string[] = [];
		const antigravityRedirect = 'antigravity://techflowasia.mittr-coder/auth/callback';
		const ctx = makeSession({
			redirectUri: () => antigravityRedirect,
			log: (message) => logs.push(message),
		});
		ctx.browser.result = false;
		const result = await ctx.session.startSignIn();
		assert.strictEqual(result.ok, false);
		const verifier = ctx.crypto.verifiers[0];
		const challenge = ctx.crypto.sha256Base64Url(verifier);
		assert.ok(
			logs.some((line) => line.includes('sign-in: could not open browser for dev') && line.includes(antigravityRedirect)),
			logs.join('\n')
		);
		for (const line of logs) {
			assert.ok(!line.includes(verifier) && !line.includes(challenge), line);
		}
	});

	test('a second sign-in replaces the first attempt: only the newer one can be completed', async () => {
		const ctx = makeSession();
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		await start(ctx);
		await start(ctx);
		assert.strictEqual(ctx.crypto.verifiers.length, 2);
		await ctx.session.completeSignIn('code-from-second');
		const [call] = ctx.server.callsTo('/auth/desktop/exchange');
		assert.strictEqual((call.body as { code_verifier: string }).code_verifier, ctx.crypto.verifiers[1]);
		assert.notStrictEqual(ctx.crypto.verifiers[0], ctx.crypto.verifiers[1]);
		assert.deepStrictEqual(await ctx.session.completeSignIn('code-from-first'), { kind: 'ignored' }, 'the older attempt is gone');
	});

	test('the status has the name and no token material', async () => {
		const ctx = await signedIn();
		const status = await ctx.session.status();
		assert.deepStrictEqual(status, { signedIn: true, displayName: 'Somchai' });
		const text = JSON.stringify(status);
		for (const secret of ['access-1', 'refresh-1']) {
			assert.ok(!text.includes(secret));
		}
		assert.deepStrictEqual(await makeSession().session.status(), { signedIn: false });
	});
});

suite('Mittr session refresh', () => {
	test('a token with plenty of time left is used as it is, with no lock and no call', async () => {
		const ctx = await signedIn();
		assert.strictEqual(await ctx.session.accessToken(), 'access-1');
		assert.strictEqual(ctx.server.calls.length, 0);
		assert.strictEqual(ctx.lock.acquisitions, 0);
	});

	test('with 30 seconds left the session is refreshed first, both tokens are replaced, and the new token is returned', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		assert.strictEqual(await ctx.session.accessToken(), 'access-2');
		const [call] = ctx.server.callsTo('/auth/desktop/refresh');
		assert.deepStrictEqual(call.body, { refresh_token: 'refresh-1' });
		assert.strictEqual(call.url, `${DEV}/auth/desktop/refresh`);
		assert.strictEqual(call.client, 'mittr-coder/1.2.3');
		const stored = JSON.parse(ctx.secrets.store.get(MITTR_SESSION_SECRET) ?? '{}');
		assert.strictEqual(stored.accessToken, 'access-2');
		assert.strictEqual(stored.refreshToken, 'refresh-2');
		assert.strictEqual(ctx.lock.acquisitions, 1);
		assert.strictEqual(ctx.lock.releases, 1, 'the lock is released');
		assert.deepStrictEqual(ctx.lock.options[0], { timeoutMs: LOCK_TIMEOUT_MS, staleAfterMs: LOCK_STALE_MS });
	});

	test('the margin is a full minute', async () => {
		const ctx = await signedIn();
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		ctx.clock.advance(3_600_000 - REFRESH_MARGIN_MS);
		assert.strictEqual(await ctx.session.accessToken(), 'access-1', 'exactly 60 seconds left is not yet near');
		ctx.clock.advance(1);
		assert.strictEqual(await ctx.session.accessToken(), 'access-2');
	});

	test('another window already refreshed: the stored session is used and no refresh call is made', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.lock.beforeGrant = () => {
			storeSession(ctx.secrets, { access: 'access-from-other-window', refresh: 'refresh-from-other-window', expiresAt: ctx.clock.now() + 3_600_000 });
		};
		assert.strictEqual(await ctx.session.accessToken(), 'access-from-other-window');
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/refresh').length, 0);
		assert.strictEqual(ctx.lock.releases, 1);
	});

	test('several requests at the same moment make one refresh call and all use its result', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		const tokens = await Promise.all(Array.from({ length: 6 }, () => ctx.session.accessToken()));
		assert.deepStrictEqual(tokens, Array(6).fill('access-2'));
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/refresh').length, 1);
		assert.strictEqual(ctx.lock.acquisitions, 1);
	});

	test('a refresh that fails with the network keeps the session and the request fails with a network error', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', 'network-error');
		await rejectsWith(ctx.session.accessToken(), (error) => {
			assert.strictEqual(error.category, 'network');
			assert.ok(!error.message.includes('refresh-1') && !error.message.includes('access-1'));
		});
		assert.ok(ctx.secrets.store.has(MITTR_SESSION_SECRET), 'the session is kept');
		assert.strictEqual(ctx.state.changes, 0);
		assert.strictEqual(ctx.lock.releases, 1);
		// It works again once the network is back.
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		assert.strictEqual(await ctx.session.accessToken(), 'access-2');
	});

	test('a refresh answered with 401 removes the session and says that sign-in is needed', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', { status: 401, json: { error: { code: 'desktop_refresh_invalid' } } });
		await rejectsWith(ctx.session.accessToken(), (error) => {
			assert.strictEqual(error.category, 'authentication');
			assert.strictEqual(error.code, MITTR_SIGN_IN_REQUIRED);
		});
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: false });
		assert.strictEqual(ctx.state.changes, 1, 'the tab is told');
		assert.strictEqual(ctx.lock.releases, 1);
	});

	test('a refresh answered with something else keeps the session and reports a server problem', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', { status: 500 }, { json: { nonsense: true } });
		await rejectsWith(ctx.session.accessToken(), (error) => assert.strictEqual(error.category, 'server'));
		assert.ok(ctx.secrets.store.has(MITTR_SESSION_SECRET));
		await rejectsWith(ctx.session.accessToken(), (error) => assert.strictEqual(error.category, 'server'));
		assert.ok(ctx.secrets.store.has(MITTR_SESSION_SECRET));
	});

	test('a lock that cannot be taken in time means no refresh call, a network-style error, and the session is kept', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.lock.timeOut = true;
		await rejectsWith(ctx.session.accessToken(), (error) => assert.strictEqual(error.category, 'network'));
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/refresh').length, 0);
		assert.ok(ctx.secrets.store.has(MITTR_SESSION_SECRET));
	});

	test('a stale lock is asked to be taken over after its timeout, and the refresh then goes ahead', async () => {
		// Taking over a lock file is the lock adapter's job (tested with the extension). The session's part is to ask
		// for a takeover time shorter than a crash would last and longer than a refresh takes, and to carry on.
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		assert.strictEqual(await ctx.session.accessToken(), 'access-2');
		assert.ok(ctx.lock.options[0].staleAfterMs >= 30_000 && ctx.lock.options[0].staleAfterMs <= 120_000);
		assert.ok(ctx.lock.options[0].timeoutMs > 0);
	});

	test('a person who signs out while a refresh is running is not signed in again by its answer', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		ctx.server.onCall = async (call) => {
			if (call.path === '/auth/desktop/refresh') {
				await ctx.session.signOut();
			}
		};
		await rejectsWith(ctx.session.accessToken(), (error) => assert.strictEqual(error.code, MITTR_SIGN_IN_REQUIRED));
		assert.strictEqual(ctx.secrets.store.size, 0);
	});

	test('with nobody signed in a request gets a sign-in-needed error and nothing is sent', async () => {
		const ctx = makeSession();
		await rejectsWith(ctx.session.accessToken(), (error) => {
			assert.strictEqual(error.category, 'authentication');
			assert.strictEqual(error.code, MITTR_SIGN_IN_REQUIRED);
		});
		assert.strictEqual(ctx.server.calls.length, 0);
	});

	test('a stored value that cannot be read counts as signed out', async () => {
		const ctx = makeSession();
		for (const raw of ['not json', '{}', JSON.stringify({ accessToken: 'a', refreshToken: 'r' })]) {
			ctx.secrets.store.set(MITTR_SESSION_SECRET, raw);
			assert.deepStrictEqual(await ctx.session.status(), { signedIn: false }, raw);
		}
	});
});

suite('Mittr session after a 401', () => {
	test('the rejected token is renewed once and the request may go again', async () => {
		const ctx = await signedIn();
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		assert.strictEqual(await ctx.session.renewAfterRejection('access-1'), true);
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/refresh').length, 1);
		assert.strictEqual(await ctx.session.accessToken(), 'access-2');
	});

	test('a token that was already replaced by another request or window is not renewed again', async () => {
		const ctx = await signedIn();
		assert.strictEqual(await ctx.session.renewAfterRejection('an-older-token'), true);
		assert.strictEqual(ctx.server.calls.length, 0);
	});

	test('when Mittr refuses the renewal the session is removed and the answer is no', async () => {
		const ctx = await signedIn();
		ctx.server.reply('/auth/desktop/refresh', { status: 401 });
		assert.strictEqual(await ctx.session.renewAfterRejection('access-1'), false);
		assert.strictEqual(ctx.secrets.store.size, 0);
	});

	test('when nobody is signed in the answer is no, and when the network is down the error is reported', async () => {
		assert.strictEqual(await makeSession().session.renewAfterRejection('x'), false);
		const ctx = await signedIn();
		ctx.server.reply('/auth/desktop/refresh', 'network-error');
		await rejectsWith(ctx.session.renewAfterRejection('access-1'), (error) => assert.strictEqual(error.category, 'network'));
		assert.ok(ctx.secrets.store.has(MITTR_SESSION_SECRET));
	});

	test('the adapter gets the token and renews it through the session, end to end', async () => {
		const { createOpenAICompatibleProvider } = await import('@mittr/core');
		const ctx = await signedIn();
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		let sent = 0;
		const provider = createOpenAICompatibleProvider({
			baseUrl: `${DEV}/v1`,
			apiKey: () => ctx.session.accessToken(),
			onUnauthorized: (rejected) => ctx.session.renewAfterRejection(rejected),
			env: {},
			fetch: async (_url, init) => {
				sent++;
				const authorization = (init?.headers as Record<string, string>).authorization;
				return authorization === 'Bearer access-1'
					? new Response('{}', { status: 401 })
					: new Response('data: {"choices":[{"delta":{"content":"hi"}}]}\n\ndata: [DONE]\n\n', { status: 200 });
			},
		});
		const chunks: unknown[] = [];
		for await (const chunk of provider.stream({ model: 'mittr-fast', messages: [{ id: 'm1', role: 'user', content: 'hello' }] }, new AbortController().signal)) {
			chunks.push(chunk);
		}
		assert.strictEqual(sent, 2);
		assert.deepStrictEqual(chunks, [{ type: 'text', text: 'hi' }, { type: 'done' }]);
	});
});

suite('Sign out', () => {
	test('removes the stored session, tells the tab, and any sign-in still waiting is gone', async () => {
		const ctx = await signedIn();
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'x', refresh: 'y' }));
		await start(ctx);
		await ctx.session.signOut();
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: false });
		assert.strictEqual(ctx.state.changes, 1);
		assert.deepStrictEqual(await ctx.session.completeSignIn('code'), { kind: 'ignored' });
	});

	test('signing out when nobody is signed in is harmless', async () => {
		const ctx = makeSession();
		await ctx.session.signOut();
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: false });
	});
});

suite('Where the token goes', () => {
	test('the environments are constants: prod and dev over HTTPS, local on loopback', () => {
		assert.deepStrictEqual(MITTR_ORIGINS, {
			prod: 'https://api.mittr.asia',
			dev: 'https://api-dev.mittr.asia',
			local: 'http://localhost:3000',
		});
		assert.deepStrictEqual([...MITTR_ENVIRONMENTS], ['prod', 'dev', 'local']);
		assert.strictEqual(mittrGatewayUrl('dev'), `${DEV}/v1`);
	});

	test('a setting that is not one of the names falls back to prod and never becomes an address', () => {
		for (const value of [undefined, '', 'staging', 'https://evil.example.com', 'DEV', 'dev ']) {
			assert.strictEqual(parseMittrEnvironment(value), DEFAULT_MITTR_ENVIRONMENT, String(value));
		}
		assert.strictEqual(DEFAULT_MITTR_ENVIRONMENT, 'prod');
		for (const name of MITTR_ENVIRONMENTS) {
			assert.strictEqual(parseMittrEnvironment(name), name);
		}
	});

	test('every call, for sign-in and refresh, goes to the chosen environment and carries no token in the address', async () => {
		const ctx = await signedIn();
		ctx.clock.advance(3_600_000 - 30_000);
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		await ctx.session.accessToken();
		await start(ctx);
		const urls = [...ctx.server.calls.map((c) => c.url), ...ctx.browser.opened];
		assert.ok(urls.length >= 2);
		for (const url of urls) {
			assert.ok(url.startsWith(`${DEV}/`), url);
			assert.ok(!url.includes('access-') && !url.includes('refresh-'), url);
		}
	});

	test('local sign-in uses the loopback address', async () => {
		const ctx = makeSession();
		ctx.state.environment = 'local';
		const url = await start(ctx);
		assert.strictEqual(url.origin, 'http://localhost:3000');
	});

	test('a session from one environment is never used for another', async () => {
		const ctx = await signedIn();
		ctx.state.environment = 'prod';
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: false });
		await rejectsWith(ctx.session.accessToken(), (error) => assert.strictEqual(error.code, MITTR_SIGN_IN_REQUIRED));
		assert.strictEqual(ctx.server.calls.length, 0, 'nothing is sent to prod with a dev token');
		assert.strictEqual(await ctx.session.renewAfterRejection('access-1'), false);
		assert.strictEqual(ctx.server.calls.length, 0);
		ctx.state.environment = 'dev';
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: true, displayName: 'Somchai' });
	});

	test('a sign-in started for one environment is completed against that one, even if the setting changes meanwhile', async () => {
		const ctx = makeSession();
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		await start(ctx);
		ctx.state.environment = 'prod';
		await ctx.session.completeSignIn('code');
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/exchange')[0].url, `${DEV}/auth/desktop/exchange`);
		assert.strictEqual(ctx.server.callsTo('/auth/desktop/exchange')[0].client, 'mittr-coder/1.2.3');
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: false }, 'it was stored for dev, and prod is chosen now');
	});

	test('other providers never receive the token', async () => {
		const ctx = await signedIn();
		const secrets = ctx.secrets as FakeSecrets;
		const keys = new KeyStore(secrets);
		await keys.set('anthropic', 'sk-ant-1');
		const mock = mockFetch([]);
		for (const provider of ['anthropic', 'openai-compatible'] as const) {
			const result = await resolveProvider(provider, 'm1', {
				settings: new FakeSettings({
					'anthropic.baseUrl': 'https://proxy.example.com',
					'openaiCompatible.baseUrl': 'http://localhost:11434/v1',
				}),
				keys,
				fetch: mock.fetch,
				env: {},
			});
			assert.ok(result.ok, provider);
			try {
				for await (const _ of result.provider.stream({ model: 'm1', messages: [] }, new AbortController().signal)) {
					// consume
				}
			} catch {
				// the mock answers with an empty body; only the request matters here
			}
		}
		assert.strictEqual(mock.calls.length, 2);
		for (const call of mock.calls) {
			const everything = JSON.stringify(call);
			assert.ok(!everything.includes('access-1') && !everything.includes('refresh-1'), everything);
		}
	});
});
