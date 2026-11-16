import * as assert from 'assert';
import { ProviderError } from '@mittr/core';
import { FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PanelState } from '@mittr/protocol';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, fileSnapshot } from './fakes';

interface Rig {
	controller: ChatController;
	panel: FakePanel;
	editor: FakeEditor;
	secrets: FakeSecrets;
	setup: FakeSetup;
	providers: FakeProvider[];
	resolveCalls: Array<{ provider: string; model: string }>;
}

function rig(steps: FakeStep[] | (() => FakeStep[]), overrides: Partial<ControllerDeps> = {}, key = 'sk-ant-1'): Rig {
	const panel = new FakePanel();
	const secrets = new FakeSecrets();
	const editor = new FakeEditor();
	const setup = new FakeSetup();
	const providers: FakeProvider[] = [];
	const resolveCalls: Rig['resolveCalls'] = [];
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(secrets),
		settings: new FakeSettings({ provider: 'anthropic', model: 'm1' }),
		editor,
		setup,
		newId: () => `id${++n}`,
		resolveProvider: async (provider, model): Promise<ResolvedProvider> => {
			resolveCalls.push({ provider, model });
			const fake = new FakeProvider(typeof steps === 'function' ? steps() : steps);
			providers.push(fake);
			return { ok: true, provider: fake, apiKey: key };
		},
		...overrides,
	});
	return { controller, panel, editor, secrets, setup, providers, resolveCalls };
}

const texts = (state: PanelState) =>
	state.transcript.map((i) => {
		switch (i.kind) {
			case 'message':
				return `${i.message.role}:${i.message.content}`;
			case 'tool':
				return `tool:${i.summary}:${i.state}`;
			default:
				return `${i.kind}:${i.text}`;
		}
	});

suite('ChatController', () => {
	test('ready posts a snapshot with settings defaults and key status', async () => {
		const { controller, panel, secrets } = rig([]);
		secrets.store.set('mittr-coder.apiKey.anthropic', 'sk-ant-1');
		await controller.handle({ type: 'ready' });
		const snapshot = panel.messages[0];
		assert.strictEqual(snapshot.type, 'snapshot');
		const state = panel.last();
		assert.strictEqual(state.provider, 'anthropic');
		assert.strictEqual(state.model, 'm1');
		assert.deepStrictEqual(state.providers, [
			{ provider: 'anthropic', keyPresent: true },
			{ provider: 'openai-compatible', keyPresent: false },
		]);
		assert.ok(!JSON.stringify(panel.messages).includes('sk-ant-1'), 'no key material reaches the UI');
	});

	test('a turn streams deltas in order, then the final state holds the reply', async () => {
		const { controller, panel } = rig([{ text: 'Hel' }, { text: 'lo' }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		const events = panel.messages.flatMap((m) => (m.type === 'event' ? [m.event] : []));
		assert.deepStrictEqual(
			events.map((e) => e.type),
			['message_delta', 'message_delta', 'message_done', 'done']
		);
		assert.deepStrictEqual(texts(panel.last()), ['user:Hi', 'assistant:Hello']);
		assert.strictEqual(panel.last().running, false);
	});

	test('the state posted at send time shows the user message and running', async () => {
		const { controller, panel } = rig([{ text: 'Hello' }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		const first = panel.states()[0];
		assert.strictEqual(first.running, true);
		assert.deepStrictEqual(texts(first), ['user:Hi']);
	});

	test('a provider failure shows one error then leaves the tab ready', async () => {
		const { controller, panel } = rig([{ error: new ProviderError('authentication', 'Bad credentials') }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		const state = panel.last();
		assert.deepStrictEqual(texts(state), ['user:Hi', 'error:Bad credentials']);
		assert.strictEqual(state.running, false);
	});

	test('a key echoed in a provider error is redacted in the UI', async () => {
		const { controller, panel } = rig([{ error: new Error('invalid key sk-ant-1') }], {}, 'sk-ant-1');
		await controller.handle({ type: 'send', text: 'Hi' });
		const all = JSON.stringify(panel.messages);
		assert.ok(!all.includes('sk-ant-1'));
		assert.ok(all.includes('[redacted]'));
	});

	test('stop keeps the partial text', async () => {
		let release!: () => void;
		const gate = new Promise<void>((r) => (release = r));
		const { controller, panel } = rig([{ text: 'Hel' }, { pause: gate }, { waitForAbort: true }]);
		const running = controller.handle({ type: 'send', text: 'Hi' });
		await new Promise((r) => setTimeout(r, 20));
		assert.strictEqual(controller.isRunning, true);
		await controller.handle({ type: 'stop' });
		release();
		await running;
		assert.deepStrictEqual(texts(panel.last()), ['user:Hi', 'assistant:Hel']);
		assert.strictEqual(controller.isRunning, false);
	});

	test('a second send while running is ignored', async () => {
		let release!: () => void;
		const gate = new Promise<void>((r) => (release = r));
		const { controller, panel, providers } = rig([{ text: 'a' }, { pause: gate }, { text: 'b' }]);
		const first = controller.handle({ type: 'send', text: 'one' });
		await new Promise((r) => setTimeout(r, 20));
		await controller.handle({ type: 'send', text: 'two' });
		release();
		await first;
		assert.strictEqual(providers.length, 1);
		assert.deepStrictEqual(texts(panel.last()), ['user:one', 'assistant:ab']);
	});

	test('empty messages are ignored', async () => {
		const { controller, providers } = rig([{ text: 'x' }]);
		await controller.handle({ type: 'send', text: '   ' });
		assert.strictEqual(providers.length, 0);
	});

	test('the second turn carries the first turn to the provider', async () => {
		const { controller, providers } = rig([{ text: 'Hello' }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		await controller.handle({ type: 'send', text: 'Who are you?' });
		assert.deepStrictEqual(
			providers[1].requests[0].messages.map((m) => m.content),
			['Hi', 'Hello', 'Who are you?']
		);
	});

	test('switching model keeps the conversation and uses the new model', async () => {
		const { controller, providers, resolveCalls } = rig([{ text: 'Hello' }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		await controller.handle({ type: 'set_model', provider: 'anthropic', model: 'm2' });
		await controller.handle({ type: 'send', text: 'Again' });
		assert.strictEqual(resolveCalls[1].model, 'm2');
		assert.strictEqual(providers[1].requests[0].model, 'm2');
		assert.deepStrictEqual(
			providers[1].requests[0].messages.map((m) => m.content),
			['Hi', 'Hello', 'Again']
		);
	});

	test('recent models are offered, newest first, without duplicates', async () => {
		const { controller, panel } = rig([]);
		await controller.handle({ type: 'set_model', provider: 'anthropic', model: 'm2' });
		await controller.handle({ type: 'set_model', provider: 'anthropic', model: 'm1' });
		assert.deepStrictEqual(panel.last().recentModels, ['m1', 'm2']);
	});

	test('model changes are refused while a reply runs', async () => {
		let release!: () => void;
		const gate = new Promise<void>((r) => (release = r));
		const { controller, panel } = rig([{ text: 'a' }, { pause: gate }]);
		const running = controller.handle({ type: 'send', text: 'Hi' });
		await new Promise((r) => setTimeout(r, 20));
		await controller.handle({ type: 'set_model', provider: 'anthropic', model: 'other' });
		release();
		await running;
		assert.strictEqual(panel.last().model, 'm1');
	});

	test('new chat clears the conversation and the next turn has no history', async () => {
		const { controller, panel, providers } = rig([{ text: 'Hello' }]);
		await controller.handle({ type: 'send', text: 'Hi' });
		await controller.handle({ type: 'new_chat' });
		assert.deepStrictEqual(panel.last().transcript, []);
		await controller.handle({ type: 'send', text: 'Fresh' });
		assert.deepStrictEqual(
			providers[1].requests[0].messages.map((m) => m.content),
			['Fresh']
		);
	});

	test('missing setup sends nothing to the provider and reports the issue', async () => {
		const { controller, panel, providers } = rig([], {
			resolveProvider: async () => ({ ok: false, issue: { kind: 'missing_key', provider: 'anthropic' } }),
		});
		await controller.handle({ type: 'send', text: 'Hi' });
		assert.strictEqual(providers.length, 0);
		assert.deepStrictEqual(panel.last().setupIssue, { kind: 'missing_key', provider: 'anthropic' });
		assert.deepStrictEqual(panel.last().transcript, []);
	});

	test('fix_setup set_key runs the key flow for the provider and clears the issue', async () => {
		const { controller, panel, setup } = rig([], {
			resolveProvider: async () => ({ ok: false, issue: { kind: 'missing_key', provider: 'anthropic' } }),
		});
		await controller.handle({ type: 'send', text: 'Hi' });
		await controller.handle({ type: 'fix_setup', action: 'set_key', provider: 'anthropic' });
		assert.deepStrictEqual(setup.calls, ['setKey:anthropic']);
		assert.strictEqual(panel.last().setupIssue, undefined);
	});

	test('fix_setup open_settings opens the setting named by the issue', async () => {
		const { controller, setup } = rig([], {
			resolveProvider: async () => ({
				ok: false,
				issue: { kind: 'missing_base_url', setting: 'mittrCoder.openaiCompatible.baseUrl' },
			}),
		});
		await controller.handle({ type: 'send', text: 'Hi' });
		await controller.handle({ type: 'fix_setup', action: 'open_settings' });
		assert.deepStrictEqual(setup.calls, ['openSettings:mittrCoder.openaiCompatible.baseUrl']);
	});

	test('malformed messages are ignored and change nothing', async () => {
		const { controller, panel, providers } = rig([{ text: 'x' }]);
		for (const raw of [null, 'send', { type: 'nope' }, { type: 'send', text: 5 }, { type: 'set_model', provider: 'x', model: 'm' }]) {
			await controller.handle(raw);
		}
		assert.strictEqual(providers.length, 0);
		assert.strictEqual(panel.messages.length, 0);
	});

	test('context is sent to the provider but the transcript shows the user words and chips', async () => {
		const { controller, panel, providers, editor } = rig([{ text: 'ok' }]);
		editor.snapshot = fileSnapshot({ text: 'const a = 1;' });
		await controller.handle({ type: 'send', text: 'Explain' });
		const sent = providers[0].requests[0].messages[0].content;
		assert.ok(sent.startsWith('Explain') && sent.includes('<reference path="src/app.ts"'));
		const user = panel.last().transcript[0];
		assert.ok(user.kind === 'message');
		assert.strictEqual(user.message.content, 'Explain');
		assert.deepStrictEqual(user.attachments, [{ kind: 'file', path: 'src/app.ts', truncated: false }]);
	});

	test('a removed file chip is not sent', async () => {
		const { controller, providers, editor } = rig([{ text: 'ok' }]);
		editor.snapshot = fileSnapshot();
		await controller.handle({ type: 'set_attachments', fileEnabled: false, selectionEnabled: true });
		await controller.handle({ type: 'send', text: 'Explain' });
		assert.strictEqual(providers[0].requests[0].messages[0].content, 'Explain');
	});

	test('chips follow the active editor on refresh', async () => {
		const { controller, panel, editor } = rig([]);
		editor.snapshot = fileSnapshot();
		await controller.refresh();
		assert.strictEqual(panel.last().chips.length, 1);
		editor.snapshot = fileSnapshot({ fsPath: '/ws/.env', relativePath: '.env' });
		await controller.refresh();
		assert.deepStrictEqual(panel.last().chips, []);
		assert.ok(panel.last().contextNotice);
	});

	test('snapshot replay includes text that arrived while the tab was hidden', async () => {
		let release!: () => void;
		const gate = new Promise<void>((r) => (release = r));
		const { controller, panel } = rig([{ text: 'Hel' }, { pause: gate }, { text: 'lo' }]);
		const running = controller.handle({ type: 'send', text: 'Hi' });
		await new Promise((r) => setTimeout(r, 20));
		await controller.handle({ type: 'ready' }); // the tab is shown again mid-reply
		const mid = panel.last();
		assert.strictEqual(mid.running, true);
		assert.deepStrictEqual(texts(mid), ['user:Hi', 'assistant:Hel']);
		release();
		await running;
		assert.deepStrictEqual(texts(panel.last()), ['user:Hi', 'assistant:Hello']);
	});

	test('closing the tab mid-reply aborts the provider stream and a new controller starts empty', async () => {
		const first = rig([{ text: 'Hel' }, { waitForAbort: true }]);
		const running = first.controller.handle({ type: 'send', text: 'Hi' });
		await new Promise((r) => setTimeout(r, 20));
		first.controller.dispose();
		await running; // resolves because the abort ends the stream
		assert.strictEqual(first.controller.isRunning, false);

		const second = rig([]);
		await second.controller.handle({ type: 'ready' });
		assert.deepStrictEqual(second.panel.last().transcript, []);
	});

	test('a disposed controller ignores later messages', async () => {
		const { controller, panel } = rig([]);
		controller.dispose();
		await controller.handle({ type: 'ready' });
		assert.strictEqual(panel.messages.length, 0);
	});
});

