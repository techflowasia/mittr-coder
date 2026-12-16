import * as assert from 'assert';
import { ProviderError } from '@mittr/core';
import { MittrCatalog, MODEL_WITHDRAWN_CODE } from '../mittr-catalog';
import { makeSession, storeSession, tokenReply } from './mittr-server';

const CATALOG = '/desktop/catalog';

function catalogOf(...models: unknown[]) {
	return { json: { bundleVersion: 1, models, mcp: [], skills: [], knowledge: [] } };
}

function setup() {
	const ctx = makeSession();
	storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
	const catalog = new MittrCatalog({ session: ctx.session, fetch: ctx.server.fetch, environment: () => ctx.state.environment });
	return { ...ctx, catalog };
}

suite('Mittr model catalog', () => {
	test('choose: the picker gets the label and the alias is kept exactly as it came', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'mittr-fast', label: 'MITTR Fast', family: 'gpt' }, { alias: 'Weird/Alias:1', label: 'Odd one' }));
		const result = await ctx.catalog.load();
		assert.deepStrictEqual(result, {
			ok: true,
			models: [
				{ alias: 'mittr-fast', label: 'MITTR Fast', family: 'gpt' },
				{ alias: 'Weird/Alias:1', label: 'Odd one' },
			],
		});
		const [call] = ctx.server.callsTo(CATALOG);
		assert.strictEqual(call.url, 'https://api-dev.mittr.asia/desktop/catalog');
		assert.strictEqual(call.authorization, 'Bearer access-1');
	});

	test('a model with no label shows its alias, and entries that are not usable are skipped', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'a' }, { alias: 'b', label: '  ' }, { label: 'no alias' }, null, 'text', { alias: '' }, { alias: 'a', label: 'dup' }));
		const result = await ctx.catalog.load();
		assert.deepStrictEqual(result.models, [
			{ alias: 'a', label: 'a' },
			{ alias: 'b', label: 'b' },
		]);
	});

	test('empty: an empty list loads as a success with no models, for the chat to say so', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf());
		assert.deepStrictEqual(await ctx.catalog.load(), { ok: true, models: [] });
		assert.deepStrictEqual(ctx.catalog.models(), []);
	});

	test('failure: the chat is told and the last known list is kept', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'mittr-fast', label: 'MITTR Fast' }));
		await ctx.catalog.load();
		for (const reply of ['network-error', { status: 500 }, { json: { models: 'nope' } }, { text: 'not json' }] as const) {
			ctx.server.reply(CATALOG, reply);
			const result = await ctx.catalog.load();
			assert.strictEqual(result.ok, false, JSON.stringify(reply));
			assert.deepStrictEqual(result.models, [{ alias: 'mittr-fast', label: 'MITTR Fast' }]);
			assert.ok(!result.ok && result.message.length > 0 && !result.message.includes('access-1'));
		}
		assert.deepStrictEqual(ctx.catalog.models(), [{ alias: 'mittr-fast', label: 'MITTR Fast' }]);
	});

	test('withdrawn: the code agent_not_granted reloads the list, and the new list replaces the old', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'old', label: 'Old' }));
		await ctx.catalog.load();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'new', label: 'New' }));
		const error = new ProviderError('authentication', 'withdrawn', { status: 403, code: MODEL_WITHDRAWN_CODE });
		assert.strictEqual(await ctx.catalog.reloadIfWithdrawn(error), true);
		assert.deepStrictEqual(ctx.catalog.models(), [{ alias: 'new', label: 'New' }]);
	});

	test('other errors do not reload the list', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'a', label: 'A' }));
		for (const error of [
			new ProviderError('authentication', 'no', { status: 403, code: 'desktop_entitlement_required' }),
			new ProviderError('rate_limit', 'quota', { code: 'llm_quota_exhausted' }),
			new ProviderError('server', 'x'),
			new Error('boom'),
			'text',
		]) {
			assert.strictEqual(await ctx.catalog.reloadIfWithdrawn(error), false);
		}
		assert.strictEqual(ctx.server.callsTo(CATALOG).length, 0);
	});

	test('signed out: it says to sign in, sends nothing, and shows no models', async () => {
		const ctx = makeSession();
		const catalog = new MittrCatalog({ session: ctx.session, fetch: ctx.server.fetch, environment: () => ctx.state.environment });
		const result = await catalog.load();
		assert.strictEqual(result.ok, false);
		assert.match((result as { message: string }).message, /sign in/i);
		assert.strictEqual(ctx.server.calls.length, 0);
	});

	test('a 401 renews the token once and asks again; a second 401 asks for sign-in', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, { status: 401 }, catalogOf({ alias: 'a', label: 'A' }));
		ctx.server.reply('/auth/desktop/refresh', tokenReply(ctx.clock, { access: 'access-2', refresh: 'refresh-2' }));
		const first = await ctx.catalog.load();
		assert.strictEqual(first.ok, true);
		assert.deepStrictEqual(
			ctx.server.callsTo(CATALOG).map((c) => c.authorization),
			['Bearer access-1', 'Bearer access-2']
		);
		assert.deepStrictEqual(ctx.server.calls.map((c) => c.client), Array(3).fill('mittr-coder/1.2.3'));

		const refused = setup();
		refused.server.reply(CATALOG, { status: 401 });
		refused.server.reply('/auth/desktop/refresh', { status: 401 });
		const result = await refused.catalog.load();
		assert.strictEqual(result.ok, false);
		assert.match((result as { message: string }).message, /sign in/i);
		assert.strictEqual(refused.secrets.store.size, 0, 'the session ended');
	});

	test('calls that arrive together share one request', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'a', label: 'A' }));
		await Promise.all([ctx.catalog.load(), ctx.catalog.load(), ctx.catalog.load()]);
		assert.strictEqual(ctx.server.callsTo(CATALOG).length, 1);
	});

	test('invalidated in-flight loads cannot replace a newer catalog or detach its request', async () => {
		for (const invalidate of ['clear', 'environment'] as const) {
			const ctx = setup();
			let releaseOld!: () => void;
			let startedOld!: () => void;
			const gate = new Promise<void>((resolve) => { releaseOld = resolve; });
			const entered = new Promise<void>((resolve) => { startedOld = resolve; });
			let first = true;
			ctx.server.onCall = async (call) => {
				if (call.path === CATALOG && first) { first = false; startedOld(); await gate; }
			};
			ctx.server.reply(CATALOG, catalogOf({ alias: 'new' }), catalogOf({ alias: 'old' }));
			const old = ctx.catalog.load();
			await entered;
			if (invalidate === 'clear') {
				ctx.catalog.clear();
			} else {
				ctx.state.environment = 'prod';
				ctx.catalog.models();
				ctx.state.environment = 'dev';
			}
			const newer = ctx.catalog.load();
			await newer;
			releaseOld();
			assert.strictEqual((await old).ok, false);
			assert.deepStrictEqual(ctx.catalog.models(), [{ alias: 'new', label: 'new' }]);
		}
	});

	test('finishing an invalidated request does not detach a newer in-flight request', async () => {
		const ctx = setup();
		let releaseOld!: () => void;
		let releaseNew!: () => void;
		let startOld!: () => void;
		let startNew!: () => void;
		const oldGate = new Promise<void>((resolve) => { releaseOld = resolve; });
		const newGate = new Promise<void>((resolve) => { releaseNew = resolve; });
		const oldStarted = new Promise<void>((resolve) => { startOld = resolve; });
		const newStarted = new Promise<void>((resolve) => { startNew = resolve; });
		let calls = 0;
		ctx.server.onCall = async (call) => {
			if (call.path !== CATALOG) return;
			if (++calls === 1) { startOld(); await oldGate; }
			else { startNew(); await newGate; }
		};
		ctx.server.reply(CATALOG, catalogOf({ alias: 'old' }), catalogOf({ alias: 'new' }));
		const old = ctx.catalog.load();
		await oldStarted;
		ctx.catalog.clear();
		const newer = ctx.catalog.load();
		await newStarted;
		releaseOld();
		assert.strictEqual((await old).ok, false);
		const joined = ctx.catalog.load();
		assert.strictEqual(joined, newer);
		releaseNew();
		await Promise.all([newer, joined]);
		assert.strictEqual(ctx.server.callsTo(CATALOG).length, 2);
		assert.deepStrictEqual(ctx.catalog.models(), [{ alias: 'new', label: 'new' }]);
	});

	test('invalidate prevents an old account response from restoring its catalog', async () => {
		const ctx = setup();
		let release!: () => void;
		let started!: () => void;
		const gate = new Promise<void>((resolve) => { release = resolve; });
		const entered = new Promise<void>((resolve) => { started = resolve; });
		ctx.server.reply(CATALOG, catalogOf({ alias: 'old-account-model', label: 'Old' }));
		ctx.server.onCall = async () => { started(); await gate; };
		const loading = ctx.catalog.load();
		await entered;
		ctx.catalog.invalidate();
		release();
		assert.strictEqual((await loading).ok, false);
		assert.deepStrictEqual(ctx.catalog.models(), []);
	});

	test('clear forgets the list, and the list handed out is a copy', async () => {
		const ctx = setup();
		ctx.server.reply(CATALOG, catalogOf({ alias: 'a', label: 'A' }));
		await ctx.catalog.load();
		ctx.catalog.models()[0].label = 'changed';
		assert.strictEqual(ctx.catalog.models()[0].label, 'A');
		ctx.catalog.clear();
		assert.deepStrictEqual(ctx.catalog.models(), []);
	});

	test('an environment change while obtaining a token never sends it to the old origin', async () => {
		const ctx = setup();
		let release!: (token: string) => void;
		ctx.session.accessToken = () => new Promise<string>((resolve) => { release = resolve; });
		const loading = ctx.catalog.load();
		ctx.state.environment = 'prod';
		release('new-environment-token');
		assert.strictEqual((await loading).ok, false);
		assert.strictEqual(ctx.server.calls.length, 0);
	});

	test('the catalog is read from the environment that is chosen, with that session only', async () => {
		const ctx = setup();
		ctx.state.environment = 'prod';
		const result = await ctx.catalog.load();
		assert.strictEqual(result.ok, false);
		assert.strictEqual(ctx.server.calls.length, 0, 'a dev token is not sent to prod');
	});
});
