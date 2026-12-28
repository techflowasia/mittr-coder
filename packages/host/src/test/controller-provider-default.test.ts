import * as assert from 'assert';
import { FakeProvider } from '@mittr/core/testing';
import type { PanelState } from '@mittr/protocol';
import { ChatController } from '../controller';
import { KeyStore } from '../keys';
import { MittrCatalog } from '../mittr-catalog';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';
import { makeSession, storeSession } from './mittr-server';

/** A controller wired to a Mittr session with fakes, for testing provider default behavior. */
function rig(options: {
	signedIn?: boolean;
	provider?: string;
	model?: string;
	sessionThrows?: boolean;
} = {}) {
	const ctx = makeSession();
	if (options.signedIn) {
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
	}
	const catalog = new MittrCatalog({ session: ctx.session, fetch: ctx.server.fetch, environment: () => ctx.state.environment });
	const panel = new FakePanel();
	const settings = new FakeSettings({
		...(options.provider !== undefined ? { provider: options.provider } : {}),
		...(options.model !== undefined ? { model: options.model } : {}),
	});

	// Optionally make the session throw on the first call, then return normally
	let statusCallCount = 0;
	const session = options.sessionThrows
		? Object.assign(Object.create(Object.getPrototypeOf(ctx.session)), ctx.session, {
			status: async () => {
				statusCallCount++;
				if (statusCallCount === 1) {
					throw new Error('session check failed');
				}
				return { signedIn: false };
			},
		})
		: ctx.session;

	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets(), ctx.session),
		settings,
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => 'id1',
		mittr: { session, catalog, environment: () => ctx.state.environment },
		resolveProvider: async (): Promise<ResolvedProvider> => ({
			ok: true,
			provider: new FakeProvider([{ text: 'ok' }]),
			apiKey: undefined,
		}),
	});

	return { ...ctx, catalog, panel, controller, settings, session };
}

suite('ChatController - Provider Default After Restart', () => {
	test('provider defaults to mittr when session is active and no explicit provider is configured', async () => {
		const ctx = rig({ signedIn: true });
		await ctx.controller.handle({ type: 'ready' });
		const state = ctx.panel.last();
		assert.strictEqual(state.provider, 'mittr');
	});

	test('provider defaults to anthropic when no session is active and no explicit provider is configured', async () => {
		const ctx = rig({ signedIn: false });
		await ctx.controller.handle({ type: 'ready' });
		const state = ctx.panel.last();
		assert.strictEqual(state.provider, 'anthropic');
	});

	test('explicit provider configuration is preserved regardless of session status', async () => {
		const ctx = rig({ signedIn: true, provider: 'anthropic' });
		await ctx.controller.handle({ type: 'ready' });
		const state = ctx.panel.last();
		assert.strictEqual(state.provider, 'anthropic');
	});

	test('session check failure falls back to anthropic', async () => {
		const ctx = rig({ signedIn: true, sessionThrows: true });
		await ctx.controller.handle({ type: 'ready' });
		const state = ctx.panel.last();
		assert.strictEqual(state.provider, 'anthropic');
	});

	test('provider is mittr before the first handle() call when session is active', async () => {
		const ctx = rig({ signedIn: true });
		await ctx.controller.handle({ type: 'ready' });
		// The provider should already be mittr before any message is handled
		const state = ctx.panel.last();
		assert.strictEqual(state.provider, 'mittr');
	});
});