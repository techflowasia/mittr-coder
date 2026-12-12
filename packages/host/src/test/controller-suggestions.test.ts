import * as assert from 'assert';
import { FakeProvider, type FakeStep } from '@mittr/core/testing';
import { ChatController } from '../controller';
import { KeyStore } from '../keys';
import { ToolRegistry, createReadTools } from '@mittr/core';
import { FakeFileSystem } from '@mittr/core/testing';
import type { ControllerDeps } from '../controller';
import { FakeEditor, FakePanel, FakeSecrets, FakeSettings, FakeSetup } from './fakes';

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
