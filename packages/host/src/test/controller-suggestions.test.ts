import * as assert from 'assert';
import { FakeProvider, type FakeStep } from '@mittr/core/testing';
import { ChatController } from '../controller';
import { KeyStore } from '../keys';
import { ToolRegistry, createReadTools } from '@mittr/core';
import { FakeFileSystem } from '@mittr/core/testing';
import type { ControllerDeps } from '../controller';
import { FakeConfirm, FakeEditor, FakePanel, FakeSecrets, FakeSettings, FakeSettingsStore, FakeSetup } from './fakes';
import { MittrCatalog } from '../mittr-catalog';
import { makeSession, storeSession, tokenReply } from './mittr-server';

const reply = 'A completed explanation of the change and its next steps. '.repeat(3);
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
function rig(first: FakeStep[] = [{ text: reply }], second: FakeStep[] = [{ text: 'Run tests\nอธิบายต่อ' }], enabled: boolean | null = true, extra: Partial<ControllerDeps> = {}) {
	const panel = new FakePanel();
	const provider = new FakeProvider([first, second, [{ text: 'Next answer' }]]);
	const setting = { enabled };
	const controller = new ChatController({
		panel, keys: new KeyStore(new FakeSecrets()), settings: new FakeSettings({ provider: 'anthropic', model: 'm1' }),
		editor: new FakeEditor(), setup: new FakeSetup(),
		...(enabled === null ? {} : { suggestions: { enabled: () => setting.enabled === true } }),
		resolveProvider: async () => ({ ok: true, provider, apiKey: 'secret-key' }),
		...extra,
	});
	return { controller, panel, provider, setting };
}

suite('Controller suggestions lifecycle', () => {
	test('a hanging suggestion request times out without blocking a new turn', async function () {
		this.timeout(18_000);
		const { controller, panel, provider } = rig(undefined, [{ waitForAbort: true }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		assert.strictEqual(panel.last().running, false);
		await new Promise((resolve) => setTimeout(resolve, 15_050));
		assert.strictEqual(panel.last().suggestions, undefined);
		await controller.handle({ type: 'send', text: 'Still usable' });
		assert.strictEqual(provider.requests.length, 3);
		controller.dispose();
	});
	test('secret-file reads, including refused reads, skip suggestions', async () => {
		const { controller, panel, provider } = rig([{ toolCall: { name: 'read_file', input: { path: '.env' } } }], [{ text: reply }], true, {
			tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: { '.env': 'secret' } }))),
		});
		const turn = controller.handle({ type: 'send', text: 'Read the file' });
		await settle();
		assert.strictEqual(panel.last().pending?.kind, 'approval');
		await controller.handle({ type: 'approval_response', id: panel.last().pending!.id, decision: 'reject' });
		await turn;
		await settle();
		assert.strictEqual(provider.requests.length, 2);
		assert.strictEqual(panel.last().suggestions, undefined);
		controller.dispose();
	});
	test('step-limit replies skip suggestions', async () => {
		const { controller, provider } = rig([{ toolCall: { name: 'unknown', input: {} } }], undefined, true, {
			settings: new FakeSettings({ provider: 'anthropic', model: 'm1', maxSteps: 1 }),
			tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))),
		});
		await controller.handle({ type: 'send', text: 'Hi' });
		await settle();
		assert.strictEqual(provider.requests.length, 1);
		controller.dispose();
	});
	test('same provider/model, side response absent from transcript and next history', async () => {
		const { controller, panel, provider } = rig();
		await controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.deepStrictEqual(panel.last().suggestions, ['Run tests', 'อธิบายต่อ']);
		assert.strictEqual(provider.requests.length, 2);
		assert.strictEqual(provider.requests[1].model, 'm1');
		assert.strictEqual(provider.requests[1].tools, undefined);
		assert.ok(!JSON.stringify(panel.last().transcript).includes('Run tests'));
		await controller.handle({ type: 'send', text: 'Another question' });
		assert.ok(!JSON.stringify(provider.requests[2]).includes('Run tests'));
		controller.dispose();
	});
	test('disabled, other hosts, short, failed and cut-off replies make no extra request', async () => {
		for (const options of [rig(undefined, undefined, false), rig(undefined, undefined, null), rig([{ text: 'ok' }]), rig([{ text: reply }, { truncated: true }]), rig([{ error: new Error('failed') }])]) {
			await options.controller.handle({ type: 'send', text: 'Hi' });
			await settle();
			assert.strictEqual(options.provider.requests.length, 1);
			assert.strictEqual(options.panel.last().suggestions, undefined);
			options.controller.dispose();
		}
	});
	test('provider failure is silent', async () => {
		const { controller, panel } = rig(undefined, [{ error: new Error('private provider error') }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		await settle();
		assert.strictEqual(panel.last().running, false);
		assert.strictEqual(panel.last().suggestions, undefined);
		assert.ok(!JSON.stringify(panel.messages).includes('private provider error'));
		controller.dispose();
	});
	test('typing, navigation, model change, disabling, send and dispose discard late results', async () => {
		for (const action of ['suggestions_clear', 'new_chat', 'history_show', 'settings_show', 'set_model', 'disable', 'dispose', 'send']) {
			let release!: () => void;
			const pause = new Promise<void>((resolve) => { release = resolve; });
			const { controller, panel, setting } = rig(undefined, [{ pause }, { text: 'Stale suggestion' }]);
			await controller.handle({ type: 'send', text: 'Hi' });
			if (action === 'dispose') { controller.dispose(); }
			else if (action === 'disable') { setting.enabled = false; await controller.refresh(); }
			else if (action === 'set_model') { await controller.handle({ type: action, provider: 'anthropic', model: 'm2' }); }
			else if (action === 'send') { await controller.handle({ type: action, text: 'Another question' }); }
			else { await controller.handle({ type: action }); }
			release();
			await settle();
			assert.strictEqual(panel.last().suggestions, undefined, action);
			controller.dispose();
		}
	});
	test('cancelled turn does not suggest', async () => {
		const { controller, provider } = rig([{ waitForAbort: true }]);
		const turn = controller.handle({ type: 'send', text: 'Hi' });
		await settle();
		await controller.handle({ type: 'stop' });
		await turn;
		assert.strictEqual(provider.requests.length, 1);
		controller.dispose();
	});
});

/**
 * A controller with a real Mittr session (fakes from mittr-server) and a suggestion capability whose preference is
 * `preference`. `capability: false` leaves the capability out entirely, as a host that cannot suggest does.
 * `signedIn: 'throws'` makes the session status fail on every read.
 */
function mittrRig(options: { preference: boolean | undefined; signedIn: boolean | 'throws'; capability?: boolean }) {
	const ctx = makeSession();
	if (options.signedIn === true) {
		storeSession(ctx.secrets, { access: 'access-1', refresh: 'refresh-1', expiresAt: ctx.clock.now() + 3_600_000 });
	}
	const session = options.signedIn === 'throws'
		? Object.assign(Object.create(Object.getPrototypeOf(ctx.session)), ctx.session, { status: async () => { throw new Error('session unreadable'); } })
		: ctx.session;
	const catalog = new MittrCatalog({ session: ctx.session, fetch: ctx.server.fetch, environment: () => ctx.state.environment });
	const panel = new FakePanel();
	const provider = new FakeProvider([[{ text: reply }], [{ text: 'Run tests' }], [{ text: 'Next answer' }]]);
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets(), ctx.session),
		settings: new FakeSettings({ provider: 'mittr', model: 'mittr-fast' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		settingsPage: { store: new FakeSettingsStore(options.preference === undefined ? {} : { 'suggestions.enabled': options.preference }), confirm: new FakeConfirm(true) },
		...(options.capability === false ? {} : { suggestions: { enabled: () => options.preference } }),
		mittr: { session, catalog, environment: () => ctx.state.environment },
		resolveProvider: async () => ({ ok: true, provider, apiKey: undefined }),
	});
	return { controller, panel, provider };
}

suite('Controller suggestions: explicit opt-out and signed-in default', () => {
	test('an explicit false stays off after sign-in: the first eligible reply makes no request and shows nothing', async () => {
		const { controller, panel, provider } = mittrRig({ preference: false, signedIn: true });
		await controller.handle({ type: 'ready' });
		await controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(provider.requests.length, 1, 'only the chat reply is requested');
		assert.strictEqual(panel.last().suggestions, undefined);
		controller.dispose();
	});

	test('control: the same signed-in session with no saved preference does request suggestions', async () => {
		const { controller, panel, provider } = mittrRig({ preference: undefined, signedIn: true });
		await controller.handle({ type: 'ready' });
		await controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(provider.requests.length, 2, 'the chat reply and one suggestion request');
		assert.deepStrictEqual(panel.last().suggestions, ['Run tests']);
		controller.dispose();
	});

	test('an explicit false stays off after a fresh controller restores a signed-in session (reload)', async () => {
		const reloaded = mittrRig({ preference: false, signedIn: true });
		await reloaded.controller.handle({ type: 'ready' });
		await reloaded.controller.handle({ type: 'settings_show' });
		assert.strictEqual(reloaded.panel.last().settings?.values['suggestions.enabled'], false, 'Settings shows off');
		await reloaded.controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(reloaded.provider.requests.length, 1, 'no suggestion request after reload');
		assert.strictEqual(reloaded.panel.last().suggestions, undefined);
		reloaded.controller.dispose();
	});

	test('an unset preference follows the signed-in default: on when signed in, off when signed out, no request on ready', async () => {
		const signedIn = mittrRig({ preference: undefined, signedIn: true });
		await signedIn.controller.handle({ type: 'ready' });
		await signedIn.controller.handle({ type: 'settings_show' });
		assert.strictEqual(signedIn.panel.last().settings?.values['suggestions.enabled'], true, 'Settings shows the signed-in default');
		assert.strictEqual(signedIn.provider.requests.length, 0, 'ready makes no request');
		signedIn.controller.dispose();

		const signedOut = mittrRig({ preference: undefined, signedIn: false });
		await signedOut.controller.handle({ type: 'ready' });
		await signedOut.controller.handle({ type: 'settings_show' });
		assert.strictEqual(signedOut.panel.last().settings?.values['suggestions.enabled'], false);
		signedOut.controller.dispose();
	});

	test('an unset preference with a session that cannot be read is off', async () => {
		const { controller, panel } = mittrRig({ preference: undefined, signedIn: 'throws' });
		await controller.handle({ type: 'settings_show' });
		assert.strictEqual(panel.last().settings?.values['suggestions.enabled'], false);
		controller.dispose();
	});

	test('no suggestion capability is off, even when signed in', async () => {
		const { controller, panel } = mittrRig({ preference: undefined, signedIn: true, capability: false });
		await controller.handle({ type: 'settings_show' });
		assert.strictEqual(panel.last().settings?.values['suggestions.enabled'], false);
		controller.dispose();
	});
});

/**
 * A controller that starts signed out, with a Settings store holding `preference` (or nothing when unset). The
 * suggestion capability reads that same store, as the editor does: a value written there is what the host sees.
 */
function signInRig(preference: boolean | undefined) {
	const ctx = makeSession();
	const catalog = new MittrCatalog({ session: ctx.session, fetch: ctx.server.fetch, environment: () => ctx.state.environment });
	const panel = new FakePanel();
	const provider = new FakeProvider([[{ text: reply }], [{ text: 'Run tests' }], [{ text: 'Next answer' }]]);
	const store = new FakeSettingsStore(preference === undefined ? {} : { 'suggestions.enabled': preference });
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets(), ctx.session),
		settings: new FakeSettings({ provider: 'mittr', model: 'mittr-fast' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		settingsPage: { store, confirm: new FakeConfirm(true) },
		suggestions: {
			enabled: () => {
				const value = store.read('suggestions.enabled').value;
				return typeof value === 'boolean' ? value : undefined;
			},
		},
		mittr: { session: ctx.session, catalog, environment: () => ctx.state.environment },
		resolveProvider: async () => ({ ok: true, provider, apiKey: undefined }),
	});
	return { ctx, controller, panel, provider, store };
}

/** Signs in through the real `sign_in` and `completeSignIn` path, with the server answering the exchange and the catalog. */
async function signInThrough(r: ReturnType<typeof signInRig>) {
	r.ctx.server.reply('/auth/desktop/exchange', tokenReply(r.ctx.clock, { access: 'access-1', refresh: 'refresh-1' }));
	r.ctx.server.reply('/desktop/catalog', { json: { models: [{ alias: 'mittr-fast', label: 'MITTR Fast' }] } });
	await r.controller.handle({ type: 'sign_in' });
	const outcome = await r.controller.completeSignIn('one-time-code');
	assert.strictEqual(outcome.kind, 'signed_in');
}

suite('Controller suggestions: a late session lookup cannot publish after the user turns suggestions off', () => {
	test('the session read is blocked, the user saves false, the read is released: nothing is published and the stored value stays false', async () => {
		const r = signInRig(undefined);
		await r.controller.handle({ type: 'ready' });
		await signInThrough(r);
		// Only the suggestion gate's read is held back; the sign-in and the chat itself are not.
		let release!: () => void;
		const held = new Promise<void>((resolve) => { release = resolve; });
		let entered!: () => void;
		const inside = new Promise<void>((resolve) => { entered = resolve; });
		const realStatus = r.ctx.session.status.bind(r.ctx.session);
		// Hold only the read the suggestion gate makes once the reply is in: `startSuggestions` is where that read
		// starts, so the test waits for the reply to be shown and then holds the next read made by that gate alone.
		let shown = false;
		const post = r.panel.post.bind(r.panel);
		r.panel.post = (message) => {
			post(message);
			if (message.type === 'state' && message.state.transcript.some((i) => i.kind === 'message' && i.message.role === 'assistant')) {
				shown = true;
			}
		};
		let hold = false;
		(r.ctx.session as unknown as { status: () => Promise<unknown> }).status = async () => {
			if (hold) {
				hold = false;
				entered();
				await held;
			}
			return realStatus();
		};
		// The gate is the only caller that runs while the reply is shown and no request is pending: it is entered from
		// `startSuggestions`, which runs after `sendMessage` has pushed the final state. Hold on that call only.
		const originalStart = (r.controller as unknown as { startSuggestions: (...a: unknown[]) => Promise<void> }).startSuggestions.bind(r.controller);
		(r.controller as unknown as { startSuggestions: (...a: unknown[]) => Promise<void> }).startSuggestions = (...args: unknown[]) => {
			if (shown) { hold = true; }
			return originalStart(...args);
		};
		await r.controller.handle({ type: 'send', text: 'Explain this' });
		await inside;
		// The user saves `false` while the lookup is still running. The value is written straight to the store, not
		// through set_setting, so the controller does not clear suggestions first: only the publish-time check can
		// stop a late result from being shown.
		await r.store.write('suggestions.enabled', false);
		assert.deepStrictEqual(r.store.writes, [{ key: 'suggestions.enabled', value: false }], 'the preference is saved as false');
		release();
		await settle();
		await settle();
		assert.strictEqual(r.store.read('suggestions.enabled').value, false, 'the stored preference is false');
		// The request was already sent before the opt-out (the gate ran while the preference was unset). What the
		// opt-out must stop is the result being shown.
		assert.strictEqual(r.provider.requests.length, 2, 'the chat reply and the request the gate sent before the opt-out');
		assert.strictEqual(r.panel.last().suggestions, undefined, 'the late result is not published');
		r.controller.dispose();
	});
});

suite('Controller suggestions: sign-in and ready never change the preference or ask for suggestions', () => {
	test('explicit false: sign-in and ready write nothing and make no request; the next eligible reply makes none either', async () => {
		const r = signInRig(false);
		await r.controller.handle({ type: 'ready' });
		await signInThrough(r);
		assert.deepStrictEqual(r.store.writes, [], 'the preference is not written');
		assert.strictEqual(r.provider.requests.length, 0, 'sign-in and ready send no request');
		await r.controller.handle({ type: 'settings_show' });
		assert.strictEqual(r.panel.last().settings?.values['suggestions.enabled'], false, 'Settings stays off');
		await r.controller.handle({ type: 'settings_hide' });
		await r.controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(r.provider.requests.length, 1, 'only the chat reply is requested');
		assert.strictEqual(r.panel.last().suggestions, undefined);
		assert.deepStrictEqual(r.store.writes, [], 'still nothing written');
		r.controller.dispose();
	});

	test('unset: sign-in and ready write nothing and make no request; the next eligible reply requests suggestions', async () => {
		const r = signInRig(undefined);
		await r.controller.handle({ type: 'ready' });
		await signInThrough(r);
		assert.deepStrictEqual(r.store.writes, [], 'the preference is not written');
		assert.strictEqual(r.provider.requests.length, 0, 'sign-in and ready send no request');
		await r.controller.handle({ type: 'settings_show' });
		assert.strictEqual(r.panel.last().settings?.values['suggestions.enabled'], true, 'Settings shows the signed-in default');
		await r.controller.handle({ type: 'settings_hide' });
		await r.controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(r.provider.requests.length, 2, 'the chat reply and one suggestion request');
		assert.deepStrictEqual(r.panel.last().suggestions, ['Run tests']);
		assert.deepStrictEqual(r.store.writes, [], 'still nothing written');
		r.controller.dispose();
	});
});

suite('Controller suggestions: request failure logging', () => {
	test('a failing start logger does not prevent the suggestion request or its result', async () => {
		const attempted: string[] = [];
		const r = rig(undefined, undefined, true, { log: { info: (message) => {
			attempted.push(message);
			if (message === 'Suggested next prompts request started.') { throw new Error('logger failed'); }
		} } });
		try {
			await r.controller.handle({ type: 'send', text: 'Explain this' });
			await settle();
			assert.strictEqual(r.provider.requests.length, 2);
			assert.deepStrictEqual(r.panel.last().suggestions, ['Run tests', 'อธิบายต่อ']);
			assert.deepStrictEqual(attempted, ['Suggested next prompts request started.']);
		} finally { r.controller.dispose(); }
	});

	test('a failing failure logger does not reject the background suggestion operation', async () => {
		const attempted: string[] = [];
		const r = rig(undefined, [{ error: new Error('private provider error') }], true, { log: { info: (message) => {
			attempted.push(message);
			if (message === 'Suggested next prompts were unavailable.') { throw new Error('logger failed'); }
		} } });
		const controller = r.controller as unknown as { startSuggestions: (...args: unknown[]) => Promise<void> };
		const original = controller.startSuggestions.bind(r.controller);
		let operation: Promise<void> | undefined;
		controller.startSuggestions = (...args) => { operation = original(...args); return operation; };
		try {
			await r.controller.handle({ type: 'send', text: 'Explain this' });
			assert.ok(operation);
			await assert.doesNotReject(operation);
			assert.strictEqual(r.provider.requests.length, 2);
			assert.deepStrictEqual(attempted, ['Suggested next prompts request started.', 'Suggested next prompts were unavailable.']);
			assert.strictEqual(r.panel.last().suggestions, undefined);
		} finally { r.controller.dispose(); }
	});

	test('a failed suggestion request logs a safe message without provider details', async () => {
		const logs: string[] = [];
		const failed = rig(undefined, [{ error: new Error('private provider error') }], true, { log: { info: (message) => logs.push(message) } });
		await failed.controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(failed.provider.requests.length, 2);
		assert.deepStrictEqual(logs, ['Suggested next prompts request started.', 'Suggested next prompts were unavailable.']);
		failed.controller.dispose();
	});

	test('a successful suggestion request does not log a failure', async () => {
		const logs: string[] = [];
		const ok = rig(undefined, undefined, true, { log: { info: (message) => logs.push(message) } });
		await ok.controller.handle({ type: 'send', text: 'Explain this' });
		await settle();
		assert.strictEqual(ok.provider.requests.length, 2);
		assert.deepStrictEqual(ok.panel.last().suggestions, ['Run tests', 'อธิบายต่อ']);
		assert.deepStrictEqual(logs, ['Suggested next prompts request started.']);
		ok.controller.dispose();
	});

	test('disabled and short replies never log a suggestion request', async () => {
		for (const [steps, enabled] of [[undefined, false], [[{ text: 'short' }], true]] as Array<[FakeStep[] | undefined, boolean]>) {
			const logs: string[] = [];
			const r = rig(steps, undefined, enabled, { log: { info: (message) => logs.push(message) } });
			await r.controller.handle({ type: 'send', text: 'private conversation content' });
			await settle();
			assert.strictEqual(r.provider.requests.length, 1);
			assert.deepStrictEqual(logs, []);
			r.controller.dispose();
		}
	});
});
