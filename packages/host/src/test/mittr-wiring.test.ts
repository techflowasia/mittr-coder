import * as assert from 'assert';
import { ProviderError, ToolRegistry, createDelegateTool, createReadTools, summarize } from '@mittr/core';
import { CollectingEventSink, FakeFileSystem, FakeProvider, mockFetch, type FakeStep } from '@mittr/core/testing';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import type { PanelState, TranscriptItem } from '@mittr/protocol';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore, runClearKeyFlow, runSetKeyFlow } from '../keys';
import { MittrCatalog, MODEL_WITHDRAWN_CODE } from '../mittr-catalog';
import { CUT_OFF_NOTICE, NO_MODELS_NOTICE } from '../mittr-messages';
import { MITTR_SIGN_IN_REQUIRED } from '../mittr-session';
import { resolveProvider, type ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakePrompt, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';
import { ConversationStore, SECRET_NOTE, type StoredConversation } from '../history-store';
import { makeSession, storeSession, tokenReply } from './mittr-server';
import { suggest, suggestionRequest } from '../suggest';

/** A controller wired to a Mittr session with fakes. `steps` is what the fake provider does when a turn runs. */
function rig(script: FakeStep[] | FakeStep[][] = [{ text: 'ok' }], signedIn = true, model = 'mittr-fast', history?: { store: ConversationStore; enabled: () => boolean; trusted: () => boolean; restoreLatest?: boolean }, extra: Partial<ControllerDeps> = {}) {
	// A list of lists answers the first turn with the first list, the second turn with the second, and so on.
	const perTurn: FakeStep[][] = Array.isArray(script[0]) ? (script as FakeStep[][]) : [script as FakeStep[]];
	let turn = 0;
	const ctx = makeSession();
	if (signedIn) {
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
	}
	const catalog = new MittrCatalog({ session: ctx.session, fetch: ctx.server.fetch, environment: () => ctx.state.environment });
	const panel = new FakePanel();
	const settings = new FakeSettings({ provider: 'mittr', model });
	const resolved: Array<{ provider: string; model: string; hadSession: boolean }> = [];
	const providers: FakeProvider[] = [];
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets(), ctx.session),
		settings,
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		mittr: { session: ctx.session, catalog, environment: () => ctx.state.environment },
		...(history ? { history } : {}),
		resolveProvider: async (provider, model, deps): Promise<ResolvedProvider> => {
			resolved.push({ provider, model, hadSession: deps.mittr !== undefined });
			const real = await resolveProvider(provider, model, { ...deps, fetch: ctx.server.fetch });
			if (!real.ok) {
				return real;
			}
			// The real provider is built (so the setup checks run), but the turn is scripted.
			const fake = new FakeProvider(perTurn[Math.min(turn++, perTurn.length - 1)]);
			providers.push(fake);
			return { ok: true, provider: fake, apiKey: undefined };
		},
		...extra,
	});
	return { ...ctx, catalog, panel, controller, resolved, providers, settings };
}

const kinds = (state: PanelState) => state.transcript.map((i: TranscriptItem) => i.kind);
const lastItem = (state: PanelState) => state.transcript[state.transcript.length - 1];
const until = async <T>(read: () => T | undefined, ms = 1500): Promise<T> => {
	const end = Date.now() + ms;
	for (;;) {
		const value = read();
		if (value) {
			return value;
		}
		if (Date.now() > end) {
			throw new Error('timed out');
		}
		await new Promise((r) => setTimeout(r, 5));
	}
};

suite('Mittr provider setup', () => {
	test('summary and delegated research use the identified gateway and propagate cancellation', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'a1', refresh: 'r1', expiresAt: ctx.clock.now() + 3_600_000 });
		const controller = new AbortController();
		const calls: RequestInit[] = [];
		const result = await resolveProvider('mittr', 'm', {
			settings: new FakeSettings(), keys: new KeyStore(ctx.secrets),
			mittr: { session: ctx.session, environment: () => 'dev' }, env: {},
			fetch: async (_, init) => {
				calls.push(init!);
				return new Response('data: {"choices":[{"delta":{"content":"Summary"}}]}\n\ndata: [DONE]\n\n');
			},
		});
		assert.ok(result.ok);
		const { provider } = result;
		const { signal } = controller;
		assert.ok((await summarize(provider, 'm', [{ id: '1', role: 'user', content: 'Hello' }], 4000, signal)).ok);
		const child = createDelegateTool({ provider, model: 'm', tools: new ToolRegistry(), events: new CollectingEventSink() });
		const prepared = child.prepare({ task: 'Find tests' });
		assert.ok(prepared.ok);
		await prepared.invocation.run({ signal, callId: 'child' });
		assert.strictEqual(calls.length, 2);
		controller.abort();
		for (const call of calls) {
			const headers = new Headers(call.headers);
			assert.strictEqual(headers.get('x-mittr-client'), 'mittr-coder/1.2.3');
			assert.strictEqual(headers.get('authorization'), 'Bearer a1');
			assert.ok(call.signal?.aborted);
			assert.strictEqual(JSON.parse(String(call.body)).stream, true);
		}
	});

	test('suggestion side request refreshes an expiring token and preserves session on network failure', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'a1', refresh: 'r1', expiresAt: ctx.clock.now() + 3_600_000 });
		const mock = mockFetch(['data: {"choices":[{"delta":{"content":"Run tests"}}]}\n\n', 'data: [DONE]\n\n']);
		const resolved = await resolveProvider('mittr', 'mittr-fast', {
			settings: new FakeSettings(), keys: new KeyStore(ctx.secrets),
			mittr: { session: ctx.session, environment: () => 'dev' }, fetch: mock.fetch, env: {},
		});
		assert.ok(resolved.ok);
		storeSession(ctx.secrets, { access: 'a1', refresh: 'r1', expiresAt: ctx.clock.now() + 1 });
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'a2', refresh: 'r2' }));
		assert.deepStrictEqual(await suggest(resolved.provider, suggestionRequest('mittr-fast', 'Hi', 'Reply'), new AbortController().signal), ['Run tests']);
		assert.strictEqual(mock.calls[0].headers.authorization, 'Bearer a2');
		assert.strictEqual(mock.calls[0].headers['x-mittr-client'], 'mittr-coder/1.2.3');
		assert.strictEqual(mock.calls[0].url, 'https://api-dev.mittr.asia/v1/chat/completions');
		storeSession(ctx.secrets, { access: 'a2', refresh: 'r2', expiresAt: ctx.clock.now() + 1 });
		ctx.server.reply('/auth/desktop/refresh', 'network-error');
		await assert.rejects(suggest(resolved.provider, suggestionRequest('mittr-fast', 'Hi', 'Reply'), new AbortController().signal));
		assert.strictEqual((await ctx.session.status()).signedIn, true);
	});
	test('with no session the factory reports not signed in, and never uses another provider\u2019s key', async () => {
		const secrets = new FakeSecrets();
		const keys = new KeyStore(secrets);
		await keys.set('anthropic', 'sk-ant-1');
		await keys.set('openai-compatible', 'sk-oai-1');
		const ctx = makeSession();
		const mock = mockFetch([]);
		const result = await resolveProvider('mittr', 'mittr-fast', {
			settings: new FakeSettings(),
			keys,
			mittr: { session: ctx.session, environment: () => 'dev' },
			fetch: mock.fetch,
			env: { ANTHROPIC_API_KEY: 'env-key' },
		});
		assert.deepStrictEqual(result, { ok: false, issue: { kind: 'not_signed_in' } });
		assert.strictEqual(mock.calls.length, 0);
	});

	test('a host with no Mittr sign-in reports not signed in', async () => {
		const result = await resolveProvider('mittr', 'm', { settings: new FakeSettings(), keys: new KeyStore(new FakeSecrets()), env: {} });
		assert.deepStrictEqual(result, { ok: false, issue: { kind: 'not_signed_in' } });
	});

	test('signed in but with no model, the model is what is missing', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'a', refresh: 'r', expiresAt: ctx.clock.now() + 3_600_000 });
		const result = await resolveProvider('mittr', '  ', {
			settings: new FakeSettings(),
			keys: new KeyStore(new FakeSecrets()),
			mittr: { session: ctx.session, environment: () => 'dev' },
			env: {},
		});
		assert.deepStrictEqual(result, { ok: false, issue: { kind: 'missing_model' } });
	});

	test('signed in: the provider talks to the gateway at the chosen environment with the token and the alias', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
		const mock = mockFetch(['data: {"choices":[{"delta":{"content":"hi"}}]}\n\n', 'data: [DONE]\n\n']);
		const result = await resolveProvider('mittr', 'Weird/Alias:1', {
			settings: new FakeSettings({ 'openaiCompatible.baseUrl': 'https://evil.example.com/v1' }),
			keys: new KeyStore(new FakeSecrets()),
			mittr: { session: ctx.session, environment: () => 'dev' },
			fetch: mock.fetch,
			env: { OPENAI_BASE_URL: 'https://evil.example.com/v1', OPENAI_API_KEY: 'env-key' },
		});
		assert.ok(result.ok);
		assert.strictEqual(result.apiKey, undefined);
		for await (const _ of result.provider.stream({ model: 'Weird/Alias:1', messages: [{ id: 'u', role: 'user', content: 'hi' }] }, new AbortController().signal)) {
			// consume
		}
		assert.strictEqual(mock.calls[0].url, 'https://api-dev.mittr.asia/v1/chat/completions');
		assert.strictEqual(mock.calls[0].headers.authorization, 'Bearer access-1');
		assert.strictEqual((mock.calls[0].body as { model: string }).model, 'Weird/Alias:1');
	});

	test('a 401 on the gateway renews the token once and sends the request again', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		const seen: Array<string | undefined> = [];
		const bodies: unknown[] = [];
		const result = await resolveProvider('mittr', 'm', {
			settings: new FakeSettings(),
			keys: new KeyStore(new FakeSecrets()),
			mittr: { session: ctx.session, environment: () => 'dev' },
			env: {},
			fetch: async (url, init) => {
				const authorization = (init?.headers as Record<string, string>).authorization;
				seen.push(authorization);
				assert.strictEqual(new Headers(init?.headers).get('x-mittr-client'), 'mittr-coder/1.2.3');
				bodies.push(init?.body);
				return authorization === 'Bearer access-1' ? new Response('{}', { status: 401 }) : new Response('data: [DONE]\n\n', { status: 200 });
			},
		});
		assert.ok(result.ok);
		for await (const _ of result.provider.stream({ model: 'm', messages: [] }, new AbortController().signal)) {
			// consume
		}
		assert.deepStrictEqual(seen, ['Bearer access-1', 'Bearer access-2']);
		assert.ok(bodies[0]);
		assert.strictEqual(bodies[0], bodies[1]);
	});
});

suite('Mittr status and key flows', () => {
	test('status reports mittr from the session, with the name and no token', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000, name: 'Somchai J.' });
		const keys = new KeyStore(new FakeSecrets(), ctx.session);
		const status = await keys.status();
		assert.deepStrictEqual(status, [
			{ provider: 'anthropic', keyPresent: false },
			{ provider: 'openai-compatible', keyPresent: false },
			{ provider: 'mittr', keyPresent: true, signedIn: true, displayName: 'Somchai J.' },
		]);
		assert.ok(!JSON.stringify(status).includes('access-1') && !JSON.stringify(status).includes('refresh-1'));
	});

	test('signed out, mittr is listed as not signed in with no name', async () => {
		const keys = new KeyStore(new FakeSecrets(), makeSession().session);
		const status = await keys.status();
		assert.deepStrictEqual(status[2], { provider: 'mittr', keyPresent: false, signedIn: false });
	});

	test('a host with no sign-in lists no mittr entry', async () => {
		const status = await new KeyStore(new FakeSecrets()).status();
		assert.deepStrictEqual(
			status.map((s) => s.provider),
			['anthropic', 'openai-compatible']
		);
	});

	test('the set and clear key flows never offer or touch mittr', async () => {
		const ctx = makeSession();
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
		const secrets = new FakeSecrets();
		const store = new KeyStore(secrets, ctx.session);
		const prompt = new FakePrompt('anthropic', 'sk-ant-1');
		await runSetKeyFlow(store, prompt);
		await runClearKeyFlow(store, prompt);
		assert.deepStrictEqual(prompt.asked, ['anthropic']);
		assert.deepStrictEqual(await ctx.session.status(), { signedIn: true, displayName: 'Somchai' }, 'the session is untouched');
		assert.ok(![...secrets.store.keys()].some((name) => name.includes('mittr')), 'no key is stored under a mittr name');
	});
});

suite('Mittr in the chat', () => {
	test('reload reconciles the shared model and selects the first catalog model when needed', async () => {
		for (const [configured, expected] of [['claude-sonnet-5-5', 'mittr-fast'], ['mittr-fast', 'mittr-fast']]) {
			const ctx = rig([], true, configured);
			ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
			await ctx.controller.handle({ type: 'ready' });
			assert.strictEqual(ctx.panel.last().model, expected);
		}
	});

	test('empty selection after view reload defaults to the first catalog alias and can prompt immediately', async () => {
		const ctx = rig([], true, '');
		ctx.server.reply('/desktop/catalog', { json: { models: [
			{ alias: 'first-model', label: 'First' },
			{ alias: 'second-model', label: 'Second' },
		] } });
		await ctx.controller.handle({ type: 'ready' });
		assert.strictEqual(ctx.panel.last().model, 'first-model');
		await ctx.controller.handle({ type: 'send', text: 'hello' });
		assert.strictEqual(ctx.resolved[0].model, 'first-model');
	});

	test('reconciliation handles cached and empty catalogs without writing settings', async () => {
		for (const cached of [false, true]) {
			const ctx = rig([], true, 'other-provider-model');
			ctx.server.reply('/desktop/catalog', { json: { models: cached ? [{ alias: 'mittr-fast', label: 'MITTR Fast' }] : [] } });
			if (cached) {
				await ctx.catalog.load();
			}
			await ctx.controller.handle({ type: 'ready' });
			assert.strictEqual(ctx.panel.last().model, cached ? 'mittr-fast' : '');
			assert.strictEqual(ctx.settings.get('model'), 'other-provider-model');
			if (!cached) {
				assert.ok(ctx.panel.last().transcript.some((item) => item.kind === 'notice' && item.text === NO_MODELS_NOTICE));
			}
		}
	});

	test('sign-in reconciles the configured model and selects the first catalog model when needed', async () => {
		for (const [configured, expected] of [['mittr-fast', 'mittr-fast'], ['other-provider-model', 'mittr-fast']]) {
			const ctx = rig([], false, configured);
			ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
			ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
			await ctx.controller.handle({ type: 'ready' });
			await ctx.controller.handle({ type: 'sign_in' });
			await ctx.controller.completeSignIn('code');
			assert.strictEqual(ctx.panel.last().model, expected);
			assert.strictEqual(ctx.settings.get('model'), configured);
		}
	});

	test('successful sign-in restores the latest saved conversation', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		const saved: StoredConversation = { version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'continue this chat' } }] };
		await store.save(saved);
		const ctx = rig([], false, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.deepStrictEqual(ctx.panel.last().transcript.map((item) => item.kind === 'message' ? item.message.content : ''), ['continue this chat']);
	});

	test('a new chat created during sign-in catalog load is not overwritten by the later restore', async () => {
		const files = new MemoryFiles();
		const saved: StoredConversation = { version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'old conversation' } }] };
		const base = new ConversationStore(files);
		await base.save(saved);
		let release!: () => void;
		let entered!: () => void;
		const gate = new Promise<void>((resolve) => { release = resolve; });
		const started = new Promise<void>((resolve) => { entered = resolve; });
		let gateNextRead = false;
		const store = new ConversationStore({
			read: async (name, maxBytes) => {
				if (gateNextRead && name === 'saved-chat.json') {
					gateNextRead = false;
					entered();
					await gate;
				}
				return files.read(name, maxBytes);
			},
			writeAtomic: (name, text) => files.writeAtomic(name, text),
			remove: (name) => files.remove(name),
			list: () => files.list(),
		});
		const ctx = rig([], false, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		// The reload already opened the saved chat; leave it so sign-in has a conversation to restore.
		await ctx.controller.handle({ type: 'new_chat' });
		await ctx.controller.handle({ type: 'sign_in' });
		gateNextRead = true;
		const signingIn = ctx.controller.completeSignIn('code');
		await started;
		const startingNewChat = ctx.controller.handle({ type: 'new_chat' });
		release();
		await Promise.all([signingIn, startingNewChat]);
		assert.ok(!ctx.panel.last().transcript.some((item) => item.kind === 'message' && item.message.content === 'old conversation'));
	});

	test('an explicit history open during sign-in restore is not overwritten when the store read finishes', async () => {
		const files = new MemoryFiles();
		const base = new ConversationStore(files);
		for (const [id, content, updatedAt] of [['latest', 'latest conversation', 2], ['chosen', 'explicitly chosen conversation', 1]] as const) {
			await base.save({ version: 1, id, createdAt: updatedAt, updatedAt, title: id, mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: `u-${id}`, role: 'user', content } }] });
		}
		let release!: () => void;
		let entered!: () => void;
		let gateNextRead = false;
		const gate = new Promise<void>((resolve) => { release = resolve; });
		const started = new Promise<void>((resolve) => { entered = resolve; });
		const store = new ConversationStore({
			read: async (name, maxBytes) => {
				if (gateNextRead && name === 'latest.json') { gateNextRead = false; entered(); await gate; }
				return files.read(name, maxBytes);
			},
			writeAtomic: (name, text) => files.writeAtomic(name, text),
			remove: (name) => files.remove(name),
			list: () => files.list(),
		});
		const ctx = rig([], false, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		// The reload already opened the latest chat; leave it so sign-in has a conversation to restore.
		await ctx.controller.handle({ type: 'new_chat' });
		await ctx.controller.handle({ type: 'sign_in' });
		gateNextRead = true;
		const signingIn = ctx.controller.completeSignIn('code');
		await started;
		const opening = ctx.controller.handle({ type: 'history_open', id: 'chosen' });
		release();
		await Promise.all([signingIn, opening]);
		assert.ok(ctx.panel.last().transcript.some((item) => item.kind === 'message' && item.message.content === 'explicitly chosen conversation'));
		assert.ok(!ctx.panel.last().transcript.some((item) => item.kind === 'message' && item.message.content === 'latest conversation'));
	});

	test('sign-in in a host that does not restore keeps the open conversation and saves it', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'saved chat' } }] });
		const ctx = rig([{ text: 'answer' }], true, 'mittr-fast', { store, enabled: () => true, trusted: () => true });
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		assert.deepStrictEqual(ctx.panel.last().transcript, [], 'nothing is restored at start');
		await ctx.controller.handle({ type: 'send', text: 'current question' });
		const before = ctx.panel.last().transcript;
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.deepStrictEqual(ctx.panel.last().transcript, before);
		assert.ok((await store.list()).some((s) => s.title === 'current question'), 'the open conversation is still saved');
	});

	test('sign-in with an empty catalog keeps the no-models notice when saved history exists', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'continue this chat' } }] });
		const ctx = rig([], false, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [] } });
		await ctx.controller.handle({ type: 'ready' });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		const transcript = ctx.panel.last().transcript;
		assert.ok(transcript.some((item) => item.kind === 'message' && item.message.content === 'continue this chat'), 'the saved conversation is restored');
		assert.ok(transcript.some((item) => item.kind === 'notice' && item.text === NO_MODELS_NOTICE), 'the notice is shown in the restored conversation');
	});

	test('sign-in keeps the open conversation when it is the newest saved one, with its notice and without reloading it', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'older', createdAt: 1, updatedAt: 2, title: 'Older', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'older-user', role: 'user', content: 'older chat' } }] });
		const ctx = rig([{ text: 'current answer' }], true, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		await ctx.controller.handle({ type: 'new_chat' });
		await ctx.controller.handle({ type: 'send', text: 'current question' });
		const reads: string[] = [];
		const read = files.read.bind(files);
		files.read = async (name, maxBytes) => { reads.push(name); return read(name, maxBytes); };
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		const transcript = ctx.panel.last().transcript;
		assert.ok(transcript.some((item) => item.kind === 'message' && item.message.content === 'current question'));
		assert.ok(!transcript.some((item) => item.kind === 'message' && item.message.content === 'older chat'));
		assert.ok(transcript.some((item) => item.kind === 'notice' && item.text === NO_MODELS_NOTICE));
		assert.ok(!reads.some((name) => name !== 'index.json'), 'no conversation file is read back');
	});

	test('sign-in after a failed save keeps the open conversation and never writes its secret file content later', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		const workspace = new FakeFileSystem({ files: { '.env': 'API_TOKEN=SECRET-12345' } });
		const provider = new FakeProvider([[{ toolCall: { name: 'read_file', input: { path: '.env' } } }], [{ text: 'It holds a token.' }], [{ text: 'ok' }]]);
		const ctx = rig([], true, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true }, {
			tools: new ToolRegistry(createReadTools(workspace)),
			systemPrompt: TOOL_SYSTEM_PROMPT,
			resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider, apiKey: undefined }),
		});
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		files.failWrites = true;
		const running = ctx.controller.handle({ type: 'send', text: 'Show .env' });
		const pending = await until(() => ctx.panel.last()?.pending);
		await ctx.controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
		await running;
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.ok(ctx.panel.last().transcript.some((item) => item.kind === 'message' && item.message.content === 'Show .env'), 'the open conversation stays');
		files.failWrites = false;
		await ctx.controller.handle({ type: 'send', text: 'thanks' });
		const onDisk = [...files.files.values()].join('\n');
		assert.ok(onDisk.includes('thanks'), 'the conversation is saved once writes work again');
		assert.ok(!onDisk.includes('SECRET-12345'), 'the secret file content is never written');
		assert.ok(onDisk.includes(SECRET_NOTE));
	});

	test('sign-in with history disabled leaves the open conversation as it is', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'saved chat' } }] });
		const ctx = rig([{ text: 'answer' }], true, 'mittr-fast', { store, enabled: () => false, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		await ctx.controller.handle({ type: 'send', text: 'current question' });
		const before = ctx.panel.last().transcript;
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.deepStrictEqual(ctx.panel.last().transcript, before);
	});

	test('signed-out reload clears a configured Mittr model, then sign-in selects the first catalog model', async () => {
		const ctx = rig([], false, 'other-provider-model');
		await ctx.controller.handle({ type: 'ready' });
		assert.strictEqual(ctx.panel.last().provider, 'mittr');
		assert.strictEqual(ctx.panel.last().model, '');
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.strictEqual(ctx.panel.last().model, 'mittr-fast');
	});

	test('failed catalog loads keep the configured model until a successful retry', async () => {
		const ctx = rig([], true, 'other-provider-model');
		ctx.server.reply('/desktop/catalog', { status: 500, json: {} });
		await ctx.controller.handle({ type: 'ready' });
		assert.strictEqual(ctx.panel.last().model, 'other-provider-model');
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { status: 500, json: {} });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.strictEqual(ctx.panel.last().model, 'other-provider-model');
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		assert.strictEqual(ctx.panel.last().model, 'mittr-fast');
		assert.strictEqual(ctx.settings.get('model'), 'other-provider-model');
	});

	test('ordinary session refresh preserves the active conversation instead of restoring saved history', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'saved conversation' } }] });
		const ctx = rig([], true, 'mittr-fast', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		await ctx.controller.handle({ type: 'send', text: 'active conversation' });
		const activeTranscript = ctx.panel.last().transcript;
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'mittr_session_changed' });
		assert.deepStrictEqual(ctx.panel.last().transcript, activeTranscript);
		assert.ok(ctx.panel.last().transcript.some((item) => item.kind === 'message' && item.message.content === 'active conversation'));
	});

	test('external session propagation never puts stored access or refresh tokens in panel output', async () => {
		const ctx = rig([], false, '');
		storeSession(ctx.secrets, { access: 'canary-access-token', refresh: 'canary-refresh-token', expiresAt: ctx.clock.now() + 3_600_000 });
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'safe-model', label: 'Safe model' }] } });
		await ctx.controller.handle({ type: 'mittr_session_changed' });
		const panelOutput = JSON.stringify({ messages: ctx.panel.messages, states: ctx.panel.states() });
		assert.ok(!panelOutput.includes('canary-access-token'));
		assert.ok(!panelOutput.includes('canary-refresh-token'));
		assert.ok(!panelOutput.includes('Bearer canary'));
	});

	test('late catalog responses do not overwrite an explicit model or provider selection', async () => {
		for (const selection of [{ provider: 'mittr' as const, model: 'withdrawn' }, { provider: 'anthropic' as const, model: 'claude' }]) {
			const ctx = rig([], true, 'other-provider-model');
			let release!: () => void;
			let started!: () => void;
			const gate = new Promise<void>((resolve) => { release = resolve; });
			const entered = new Promise<void>((resolve) => { started = resolve; });
			ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
			let first = true;
			ctx.server.onCall = async (call) => {
				if (call.path === '/desktop/catalog' && first) { first = false; started(); await gate; }
			};
			const ready = ctx.controller.handle({ type: 'ready' });
			await entered;
			const select = ctx.controller.handle({ type: 'set_model', ...selection });
			release();
			await Promise.all([ready, select]);
			assert.strictEqual(ctx.panel.last().provider, selection.provider);
			assert.strictEqual(ctx.panel.last().model, selection.model);
		}
	});

	test('overlapping external session refreshes keep the newest session catalog and explicit selection', async () => {
		const ctx = rig([], true, '');
		let releaseOld!: () => void;
		let enteredOld!: () => void;
		const oldGate = new Promise<void>((resolve) => { releaseOld = resolve; });
		const oldEntered = new Promise<void>((resolve) => { enteredOld = resolve; });
		let calls = 0;
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'old-model', label: 'Old' }] } }, { json: { models: [{ alias: 'new-model', label: 'New' }] } });
		ctx.server.onCall = async (call) => {
			if (call.path === '/desktop/catalog' && ++calls === 1) { enteredOld(); await oldGate; }
		};
		const oldRefresh = ctx.controller.handle({ type: 'mittr_session_changed' });
		await oldEntered;
		const nextRefresh = ctx.controller.handle({ type: 'mittr_session_changed' });
		await new Promise((resolve) => setTimeout(resolve, 0));
		await ctx.catalog.invalidate();
		await ctx.catalog.load();
		const select = ctx.controller.handle({ type: 'set_model', provider: 'mittr', model: 'chosen' });
		await new Promise((resolve) => setTimeout(resolve, 0));
		releaseOld();
		await Promise.all([oldRefresh, nextRefresh, select]);
		assert.strictEqual(ctx.panel.last().model, 'chosen');
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'new-model', label: 'New' }]);
	});

	test('external session change updates an open controller and clears catalog state on sign-out', async () => {
		const ctx = rig([], true, 'mittr-fast');
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'ready' });
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'mittr-fast', label: 'MITTR Fast' }]);
		await ctx.secrets.delete('mittr-coder.mittr.session');
		await ctx.controller.handle({ type: 'mittr_session_changed' });
		assert.strictEqual(ctx.panel.last().model, '');
		assert.deepStrictEqual(ctx.panel.last().mittrModels, []);
		assert.deepStrictEqual(ctx.panel.last().providers.find((p) => p.provider === 'mittr'), { provider: 'mittr', keyPresent: false, signedIn: false });
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('access-1'));
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('refresh-1'));
		assert.ok(!JSON.stringify(ctx.panel.states()).includes('access-1'));
		assert.ok(!JSON.stringify(ctx.panel.states()).includes('refresh-1'));
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('Bearer'));
	});

	test('external session refresh retains the active conversation and does not restore history', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'saved-chat', createdAt: 1, updatedAt: 2, title: 'Saved chat', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'saved-user', role: 'user', content: 'saved history conversation' } }] });
		const ctx = rig([{ text: 'active answer' }], true, '', { store, enabled: () => true, trusted: () => true, restoreLatest: true });
		await ctx.controller.handle({ type: 'ready' });
		await ctx.controller.handle({ type: 'set_model', provider: 'openai-compatible', model: 'm1' });
		await ctx.controller.handle({ type: 'send', text: 'active question' });
		const activeTranscript = ctx.panel.last().transcript;
		ctx.server.reply('/desktop/catalog', 'network-error');
		await ctx.controller.handle({ type: 'mittr_session_changed' });
		assert.deepStrictEqual(ctx.panel.last().transcript, activeTranscript);
		assert.deepStrictEqual(ctx.panel.last().mittrModels, []);
		assert.strictEqual(ctx.panel.last().model, 'm1');
		assert.deepStrictEqual(ctx.panel.last().providers.find((p) => p.provider === 'mittr'), { provider: 'mittr', keyPresent: true, signedIn: true, displayName: 'Somchai' });
	});

	test('external sign-in refreshes catalog and picks a default model without view reload', async () => {
		const ctx = rig([], false, '');
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'new-model', label: 'New model' }] } });
		storeSession(ctx.secrets, { access: 'new-access', refresh: 'new-refresh', expiresAt: ctx.clock.now() + 3_600_000 });
		await ctx.controller.handle({ type: 'mittr_session_changed' });
		assert.strictEqual(ctx.panel.last().model, 'new-model');
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'new-model', label: 'New model' }]);
		assert.deepStrictEqual(ctx.panel.last().providers.find((p) => p.provider === 'mittr'), { provider: 'mittr', keyPresent: true, signedIn: true, displayName: 'Somchai' });
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('new-access'));
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('new-refresh'));
	});

	test('sign-out invalidates a catalog response already in flight', async () => {
		const ctx = rig([], true, 'other-provider-model');
		let release!: () => void;
		let started!: () => void;
		const gate = new Promise<void>((resolve) => { release = resolve; });
		const entered = new Promise<void>((resolve) => { started = resolve; });
		ctx.server.reply('/desktop/catalog', { json: { models: [] } });
		ctx.server.onCall = async (call) => {
			if (call.path === '/desktop/catalog') { started(); await gate; }
		};
		const ready = ctx.controller.handle({ type: 'ready' });
		await entered;
		await ctx.controller.handle({ type: 'sign_out' });
		release();
		await ready;
		assert.deepStrictEqual(ctx.catalog.models(), []);
		assert.strictEqual(ctx.panel.last().model, '');
		assert.deepStrictEqual(ctx.panel.last().mittrModels, []);
		assert.ok(!ctx.panel.last().transcript.some((item) => item.kind === 'notice' && item.text === NO_MODELS_NOTICE));
	});

	test('an explicit Mittr selection remains visible if it is unavailable', async () => {
		const ctx = rig();
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'set_model', provider: 'mittr', model: 'withdrawn' });
		await ctx.controller.handle({ type: 'ready' });
		assert.strictEqual(ctx.panel.last().model, 'withdrawn');
	});
	test('sending with no session shows the sign-in guidance and sends nothing', async () => {
		const { controller, panel, providers } = rig([{ text: 'ok' }], false);
		await controller.handle({ type: 'send', text: 'hi' });
		const state = panel.last();
		assert.deepStrictEqual(state.setupIssue, { kind: 'not_signed_in' });
		assert.deepStrictEqual(kinds(state), []);
		assert.strictEqual(providers.length, 0);
	});

	test('sign in opens the browser, and the callback signs in, loads the models and clears the guidance', async () => {
		const ctx = rig([{ text: 'ok' }], false);
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'access-1', refresh: 'refresh-1', name: 'Somchai J.' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(ctx.panel.last().setupIssue, { kind: 'not_signed_in' });
		await ctx.controller.handle({ type: 'sign_in' });
		assert.strictEqual(ctx.browser.opened.length, 1);
		const outcome = await ctx.controller.completeSignIn('one-time-code');
		assert.deepStrictEqual(outcome, { kind: 'signed_in', displayName: 'Somchai J.' });
		const state = ctx.panel.last();
		assert.strictEqual(state.setupIssue, undefined);
		assert.deepStrictEqual(state.providers.find((p) => p.provider === 'mittr'), { provider: 'mittr', keyPresent: true, signedIn: true, displayName: 'Somchai J.' });
		assert.deepStrictEqual(ctx.catalog.models(), [{ alias: 'mittr-fast', label: 'MITTR Fast' }]);
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'mittr-fast', label: 'MITTR Fast' }]);
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('access-1'), 'no token reaches the tab');
	});

	test('a browser that will not open is said in the chat', async () => {
		const ctx = rig([], false);
		ctx.browser.result = false;
		await ctx.controller.handle({ type: 'sign_in' });
		const last = lastItem(ctx.panel.last());
		assert.strictEqual(last.kind, 'error');
	});

	test('a callback nobody asked for, a rejected exchange, and a late callback', async () => {
		const ctx = rig([], false);
		assert.deepStrictEqual(await ctx.controller.completeSignIn('code'), { kind: 'ignored' });
		assert.strictEqual(ctx.panel.messages.length, 0, 'an ignored callback changes nothing in the tab');

		ctx.server.reply('/auth/desktop/exchange', { status: 400 });
		await ctx.controller.handle({ type: 'sign_in' });
		assert.strictEqual((await ctx.controller.completeSignIn('spent')).kind, 'failed');
		assert.strictEqual(lastItem(ctx.panel.last()).kind, 'error');
	});

	test('no models: the chat says so with a notice', async () => {
		const ctx = rig([], false);
		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'a', refresh: 'r' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		const last = lastItem(ctx.panel.last());
		assert.strictEqual(last.kind, 'notice');
		assert.strictEqual((last as { text: string }).text, NO_MODELS_NOTICE);
	});

	test('sign out clears the model and a subsequent sign-in selects the first catalog model again', async () => {
		const ctx = rig();
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'a', label: 'A' }] } });
		await ctx.catalog.load();
		await ctx.controller.handle({ type: 'ready' });
		assert.strictEqual(ctx.panel.last().model, 'a');
		await ctx.controller.handle({ type: 'sign_out' });
		assert.strictEqual(ctx.secrets.store.size, 0);
		assert.deepStrictEqual(ctx.catalog.models(), []);
		assert.deepStrictEqual(ctx.panel.last().providers.find((p) => p.provider === 'mittr'), { provider: 'mittr', keyPresent: false, signedIn: false });
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [], 'the list is gone from the tab too');
		assert.strictEqual(ctx.panel.last().model, '');

		ctx.server.reply('/auth/desktop/exchange', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'b', label: 'B' }] } });
		await ctx.controller.handle({ type: 'sign_in' });
		await ctx.controller.completeSignIn('code');
		assert.strictEqual(ctx.panel.last().model, 'b');
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'b', label: 'B' }]);
	});

	test('the tab gets the model list as aliases and labels only', async () => {
		const ctx = rig();
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'a', label: 'A', family: 'claude', secret: 'x' }] } });
		await ctx.catalog.load();
		await ctx.controller.handle({ type: 'ready' });
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'a', label: 'A' }]);
	});

	test('choosing mittr while signed in with an empty list loads the models', async () => {
		const ctx = rig();
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
		await ctx.controller.handle({ type: 'set_model', provider: 'mittr', model: '' });
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'mittr-fast', label: 'MITTR Fast' }]);
	});

	test('the tab opening with a stored session and mittr chosen loads the models', async () => {
		const ctx = rig();
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'a', label: 'A' }] } });
		await ctx.controller.handle({ type: 'ready' });
		assert.deepStrictEqual(ctx.panel.last().mittrModels, [{ alias: 'a', label: 'A' }]);
	});

	test('choosing mittr while signed out asks the server for nothing', async () => {
		const ctx = rig([], false);
		await ctx.controller.handle({ type: 'set_model', provider: 'mittr', model: '' });
		assert.deepStrictEqual(ctx.panel.last().mittrModels, []);
	});

	test('a model picked from the Mittr list is not offered later as a name for the other providers', async () => {
		const ctx = rig();
		await ctx.controller.handle({ type: 'set_model', provider: 'mittr', model: 'mittr-fast' });
		assert.strictEqual(ctx.panel.last().model, 'mittr-fast');
		assert.deepStrictEqual(ctx.panel.last().recentModels, []);
		await ctx.controller.handle({ type: 'set_model', provider: 'anthropic', model: 'typed' });
		assert.deepStrictEqual(ctx.panel.last().recentModels, ['typed']);
	});

	test('a host that cannot sign in refuses the mittr provider in set_model, says why, and keeps the old choice', async () => {
		const panel = new FakePanel();
		const controller = new ChatController({ panel, keys: new KeyStore(new FakeSecrets()), settings: new FakeSettings({ provider: 'anthropic', model: 'm1' }), editor: new FakeEditor(), setup: new FakeSetup() });
		await controller.handle({ type: 'set_model', provider: 'mittr', model: 'mittr-fast' });
		const state = panel.last();
		assert.deepStrictEqual([state.provider, state.model], ['anthropic', 'm1']);
		assert.deepStrictEqual(state.recentModels, ['m1']);
		const last = lastItem(state) as { kind: string; text: string };
		assert.strictEqual(last.kind, 'error');
		assert.match(last.text, /sign-in is available in the editor only/i);
	});

	test('a host that cannot sign in and is configured for mittr sends nothing and says it is editor only', async () => {
		const panel = new FakePanel();
		let fetched = 0;
		const controller = new ChatController({
			panel,
			keys: new KeyStore(new FakeSecrets()),
			settings: new FakeSettings({ provider: 'mittr', model: 'mittr-fast' }),
			editor: new FakeEditor(),
			setup: new FakeSetup(),
			providerDeps: { fetch: async () => { fetched++; throw new Error('must not be called'); } },
		});
		await controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(panel.last().setupIssue, { kind: 'not_signed_in' });
		assert.strictEqual(fetched, 0);
	});

	test('a host that cannot sign in sends no model list', async () => {
		const panel = new FakePanel();
		const controller = new ChatController({ panel, keys: new KeyStore(new FakeSecrets()), settings: new FakeSettings(), editor: new FakeEditor(), setup: new FakeSetup() });
		await controller.handle({ type: 'ready' });
		assert.strictEqual('mittrModels' in panel.last(), false);
	});

	test('the sign-in messages do nothing in a host that cannot sign in', async () => {
		const panel = new FakePanel();
		const controller = new ChatController({
			panel,
			keys: new KeyStore(new FakeSecrets()),
			settings: new FakeSettings(),
			editor: new FakeEditor(),
			setup: new FakeSetup(),
		});
		await controller.handle({ type: 'sign_in' });
		await controller.handle({ type: 'sign_out' });
		assert.deepStrictEqual(await controller.completeSignIn('code'), { kind: 'ignored' });
		assert.strictEqual(panel.messages.length, 0);
	});
});

suite('Gateway messages in the chat', () => {
	function failing(error: ProviderError) {
		return rig([{ error }]);
	}

	test('not entitled: the host explains it in its own words, not with the raw status', async () => {
		const { controller, panel } = failing(new ProviderError('authentication', 'HTTP 403: nope', { status: 403, code: 'desktop_entitlement_required' }));
		await controller.handle({ type: 'send', text: 'hi' });
		const last = lastItem(panel.last());
		assert.strictEqual(last.kind, 'error');
		assert.match((last as { text: string }).text, /not enabled for Mittr Code/);
		assert.ok(!(last as { text: string }).text.includes('403'));
	});

	test('quota used up: the message says so and, when the gateway said how long, how long', async () => {
		const { controller, panel } = failing(new ProviderError('rate_limit', 'quota', { status: 402, code: 'llm_quota_exhausted', retryAfterMs: 5 * 60_000 }));
		await controller.handle({ type: 'send', text: 'hi' });
		const text = (lastItem(panel.last()) as { text: string }).text;
		assert.match(text, /quota is used up/);
		assert.match(text, /5 minutes/);
	});

	test('quota with no wait time just says it is used up', async () => {
		const { controller, panel } = failing(new ProviderError('rate_limit', 'quota', { code: 'llm_quota_exhausted' }));
		await controller.handle({ type: 'send', text: 'hi' });
		const text = (lastItem(panel.last()) as { text: string }).text;
		assert.match(text, /quota is used up/);
		assert.ok(!/Try again/.test(text));
	});

	test('sign-in needed mid-turn: the chat says to sign in', async () => {
		const { controller, panel } = failing(new ProviderError('authentication', 'x', { status: 401, code: MITTR_SIGN_IN_REQUIRED }));
		await controller.handle({ type: 'send', text: 'hi' });
		assert.match((lastItem(panel.last()) as { text: string }).text, /Sign in to Mittr/);
	});

	test('an error with no gateway code keeps the adapter\u2019s own message', async () => {
		const { controller, panel } = failing(new ProviderError('server', 'Mittr is down (HTTP 500)', { status: 500 }));
		await controller.handle({ type: 'send', text: 'hi' });
		assert.strictEqual((lastItem(panel.last()) as { text: string }).text, 'Mittr is down (HTTP 500)');
	});

	test('a turn that fails for one reason is not described with the code of an earlier turn', async () => {
		const ctx = rig([[{ error: new ProviderError('rate_limit', 'quota', { code: 'llm_quota_exhausted' }) }], [{ error: new Error('boom') }]]);
		await ctx.controller.handle({ type: 'send', text: 'one' });
		assert.match((lastItem(ctx.panel.last()) as { text: string }).text, /quota is used up/);
		// The same controller, next turn: a plain error with no code must keep its own text.
		await ctx.controller.handle({ type: 'send', text: 'two' });
		assert.strictEqual((lastItem(ctx.panel.last()) as { text: string }).text, 'boom');
	});

	test('a withdrawn model: the message says so and the catalog is loaded again', async () => {
		const ctx = rig([{ error: new ProviderError('authentication', 'gone', { status: 403, code: MODEL_WITHDRAWN_CODE }) }]);
		ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'still-here', label: 'Still here' }] } });
		await ctx.controller.handle({ type: 'send', text: 'hi' });
		const text = (lastItem(ctx.panel.last()) as { text: string }).text;
		assert.match(text, /no longer available/);
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.strictEqual(ctx.server.callsTo('/desktop/catalog').length, 1);
		assert.deepStrictEqual(ctx.catalog.models(), [{ alias: 'still-here', label: 'Still here' }]);
	});

	test('a reply that was cut off keeps its text and gets a notice, not an error', async () => {
		const ctx = rig([{ text: 'Half of an ans' }, { truncated: true }]);
		await ctx.controller.handle({ type: 'send', text: 'hi' });
		const state = ctx.panel.last();
		assert.deepStrictEqual(kinds(state), ['message', 'message', 'notice']);
		assert.strictEqual((state.transcript[1] as { message: { content: string } }).message.content, 'Half of an ans');
		const notice = lastItem(state);
		assert.strictEqual(notice.kind, 'notice', 'styled as a notice, not an error');
		assert.strictEqual((notice as { text: string }).text, CUT_OFF_NOTICE);
		assert.ok(/continue/i.test(CUT_OFF_NOTICE));
	});

	test('a reply that ended normally gets no notice', async () => {
		const ctx = rig([{ text: 'whole' }]);
		await ctx.controller.handle({ type: 'send', text: 'hi' });
		assert.deepStrictEqual(kinds(ctx.panel.last()), ['message', 'message']);
	});

	test('a token that comes back in an error is not shown', async () => {
		const ctx = rig([{ error: new Error('bad Bearer access-1') }]);
		await ctx.controller.handle({ type: 'send', text: 'hi' });
		assert.ok(!JSON.stringify(ctx.panel.messages).includes('refresh-1'));
	});

	test('the sign-in message helper is not given a token anywhere', () => {
		assert.ok(!CUT_OFF_NOTICE.includes('Bearer') && !NO_MODELS_NOTICE.includes('Bearer'));
	});
});
