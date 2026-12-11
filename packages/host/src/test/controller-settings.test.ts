import * as assert from 'assert';
import { ToolRegistry, createEditTools, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PendingRequest, SettingKey } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController } from '../controller';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeConfirm, FakeEditor, FakePanel, FakeSecrets, FakeSettings, FakeSettingsStore, FakeSetup } from './fakes';

type Approval = Extract<PendingRequest, { kind: 'approval' }>;

function rig(options: { store?: FakeSettingsStore | null; confirm?: FakeConfirm; replies?: FakeStep[][] } = {}) {
	const panel = new FakePanel();
	const store = options.store === null ? undefined : (options.store ?? new FakeSettingsStore());
	const confirm = options.confirm ?? new FakeConfirm(true);
	const files = new FakeFileSystem({ files: { 'src/app.ts': 'const a = 1;' } });
	const secrets = new FakeSecrets();
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(secrets),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(files)),
		changeTools: createEditTools(files),
		autoApprove: { settings: () => ({ editFile: false, createFile: false, commands: [] }), trusted: () => true },
		systemPrompt: TOOL_SYSTEM_PROMPT,
		...(store ? { settingsPage: { store, confirm } } : {}),
		resolveProvider: async (): Promise<ResolvedProvider> => ({
			ok: true,
			provider: Object.assign(new FakeProvider(options.replies ?? [[{ text: 'ok' }]]), { endpoint: 'gateway.example.com' }),
			apiKey: 'sk-secret-key-1',
		}),
	});
	return { controller, panel, store, confirm, secrets };
}

const set = (controller: ChatController, key: SettingKey, value: unknown) => controller.handle({ type: 'set_setting', key, value });
const until = async <T>(read: () => T | undefined | false, what: string, ms = 1500): Promise<T> => {
	const end = Date.now() + ms;
	for (;;) {
		const value = read();
		if (value) {
			return value;
		}
		if (Date.now() > end) {
			throw new Error(`timed out waiting for ${what}`);
		}
		await new Promise((r) => setTimeout(r, 5));
	}
};

suite('ChatController settings page', () => {
	test('the page is closed until it is opened, and show and hide push the state', async () => {
		const { controller, panel } = rig();
		await controller.handle({ type: 'ready' });
		assert.strictEqual(panel.last().settings, undefined);
		await controller.handle({ type: 'settings_show' });
		assert.ok(panel.last().settings);
		await controller.handle({ type: 'settings_hide' });
		assert.strictEqual(panel.last().settings, undefined);
	});

	test('the view shows the defaults in use when nothing is set', async () => {
		const { controller, panel } = rig();
		await controller.handle({ type: 'settings_show' });
		const view = panel.last().settings!;
		assert.strictEqual(view.values['mittr.environment'], 'prod');
		assert.strictEqual(view.values.maxSteps, 25);
		assert.strictEqual(view.values.contextWindow, 100_000);
		assert.strictEqual(view.values['history.enabled'], true);
		assert.strictEqual(view.values['autoApprove.editFile'], false);
		assert.deepStrictEqual(view.values['autoApprove.commands'], []);
		assert.deepStrictEqual(view.overridden, []);
	});

	test('a stored value that is not valid shows as the default in use', async () => {
		const store = new FakeSettingsStore({ maxSteps: 0, contextWindow: 10, 'mittr.environment': 'staging', 'autoApprove.commands': ['npm test', 'rm -rf x && y', 'npm test'] });
		const { controller, panel } = rig({ store });
		await controller.handle({ type: 'settings_show' });
		const values = panel.last().settings!.values;
		assert.strictEqual(values.maxSteps, 25);
		assert.strictEqual(values.contextWindow, 100_000);
		assert.strictEqual(values['mittr.environment'], 'prod');
		assert.deepStrictEqual(values['autoApprove.commands'], ['npm test']);
	});

	test('a workspace override and the MCP server names are shown', async () => {
		const store = new FakeSettingsStore({ maxSteps: 40 });
		store.overridden.add('maxSteps');
		store.mcpServers = { names: ['git', 'files'], invalid: 1 };
		const { controller, panel } = rig({ store });
		await controller.handle({ type: 'settings_show' });
		const view = panel.last().settings!;
		assert.deepStrictEqual(view.overridden, ['maxSteps']);
		assert.deepStrictEqual(view.mcp, { names: ['git', 'files'], invalid: 1 });
	});

	test('New chat and History close the page, and opening the page closes History', async () => {
		const { controller, panel } = rig();
		await controller.handle({ type: 'settings_show' });
		await controller.handle({ type: 'new_chat' });
		assert.strictEqual(panel.last().settings, undefined);
		await controller.handle({ type: 'settings_show' });
		await controller.handle({ type: 'history_show' });
		assert.strictEqual(panel.last().settings, undefined);
		assert.ok(panel.last().history);
		await controller.handle({ type: 'settings_show' });
		assert.strictEqual(panel.last().history, undefined);
		assert.ok(panel.last().settings);
	});

	test('a setting is written at once when it needs no question, and the page shows it saved', async () => {
		const { controller, panel, store, confirm } = rig();
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 40);
		assert.deepStrictEqual(store!.writes, [{ key: 'maxSteps', value: 40 }]);
		assert.strictEqual(confirm.requests.length, 0);
		const view = panel.last().settings!;
		assert.strictEqual(view.values.maxSteps, 40);
		assert.strictEqual(view.saved?.key, 'maxSteps');
		assert.strictEqual(view.refused, undefined);
	});

	test('a value that is the same as the stored one is not written', async () => {
		const { controller, store } = rig({ store: new FakeSettingsStore({ maxSteps: 40 }) });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 40);
		assert.deepStrictEqual(store!.writes, []);
	});

	test('a widening change asks first, names the old and new value, and writes only after the user agrees', async () => {
		const { controller, store, confirm } = rig();
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'autoApprove.editFile', true);
		assert.strictEqual(confirm.requests.length, 1);
		assert.match(confirm.requests[0].detail, /Now: off/);
		assert.match(confirm.requests[0].detail, /New: on/);
		assert.deepStrictEqual(store!.writes, [{ key: 'autoApprove.editFile', value: true }]);
	});

	test('nothing is written when the user declines, and the page shows the stored value', async () => {
		const { controller, panel, store } = rig({ confirm: new FakeConfirm(false) });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'autoApprove.createFile', true);
		assert.deepStrictEqual(store!.writes, []);
		assert.strictEqual(panel.last().settings!.values['autoApprove.createFile'], false);
		assert.strictEqual(panel.last().settings!.saved, undefined);
	});

	test('a dialog that throws counts as declined', async () => {
		const confirm = new FakeConfirm(true);
		confirm.confirm = async () => {
			throw new Error('closed');
		};
		const { controller, store } = rig({ confirm });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'autoApprove.editFile', true);
		assert.deepStrictEqual(store!.writes, []);
	});

	test('lowering changes write without asking', async () => {
		const store = new FakeSettingsStore({ 'autoApprove.editFile': true, 'autoApprove.commands': ['a', 'b'], 'anthropic.baseUrl': 'https://x.example' });
		const { controller, confirm } = rig({ store });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'autoApprove.editFile', false);
		await set(controller, 'autoApprove.commands', ['a']);
		await set(controller, 'anthropic.baseUrl', '');
		assert.strictEqual(confirm.requests.length, 0);
		assert.strictEqual(store.writes.length, 3);
	});

	test('a message that claims the user already agreed still gets the dialog', async () => {
		const { controller, store, confirm } = rig({ confirm: new FakeConfirm(false) });
		await controller.handle({ type: 'settings_show' });
		await controller.handle({ type: 'set_setting', key: 'autoApprove.editFile', value: true, confirmed: true });
		assert.strictEqual(confirm.requests.length, 1);
		assert.deepStrictEqual(store!.writes, []);
	});

	test('a value the host refuses is not written, and the reason is shown with the stored value', async () => {
		const store = new FakeSettingsStore({ maxSteps: 30 });
		const { controller, panel } = rig({ store });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 2.5);
		await set(controller, 'anthropic.baseUrl', 'http://example.com');
		await set(controller, 'contextWindow', 100);
		await set(controller, 'autoApprove.commands', ['ls | sh']);
		assert.deepStrictEqual(store.writes, []);
		const view = panel.last().settings!;
		assert.strictEqual(view.values.maxSteps, 30);
		assert.strictEqual(view.refused?.key, 'autoApprove.commands');
		assert.match(view.refused!.reason, /simple command/);
	});

	test('a refusal is cleared by the next good change', async () => {
		const { controller, panel } = rig();
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 0);
		assert.ok(panel.last().settings!.refused);
		await set(controller, 'maxSteps', 10);
		assert.strictEqual(panel.last().settings!.refused, undefined);
	});

	test('a failed write is reported and nothing is shown as saved', async () => {
		const store = new FakeSettingsStore();
		store.failWrites = 'disk full';
		const { controller, panel } = rig({ store });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 10);
		assert.match(panel.last().settings!.refused!.reason, /disk full/);
		assert.strictEqual(panel.last().settings!.saved, undefined);
	});

	test('without a store the page does not open and nothing is written', async () => {
		const { controller, panel } = rig({ store: null });
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 10);
		assert.strictEqual(panel.states().some((s) => s.settings !== undefined), false);
	});

	test('a change is dropped while the page is closed', async () => {
		const { controller, store } = rig();
		await controller.handle({ type: 'ready' });
		await set(controller, 'maxSteps', 10);
		assert.deepStrictEqual(store!.writes, []);
	});

	test('while a dialog is open another change is dropped', async () => {
		const confirm = new FakeConfirm('wait');
		const { controller, store } = rig({ confirm });
		await controller.handle({ type: 'settings_show' });
		const first = set(controller, 'autoApprove.editFile', true);
		await until(() => confirm.requests.length === 1, 'the dialog');
		await set(controller, 'maxSteps', 10);
		await set(controller, 'autoApprove.createFile', true);
		assert.strictEqual(confirm.requests.length, 1);
		confirm.reply(true);
		await first;
		assert.deepStrictEqual(store!.writes, [{ key: 'autoApprove.editFile', value: true }]);
	});

	test('while a reply runs the locked settings are refused and the Behavior ones are written', async () => {
		const edit: FakeStep = { toolCall: { name: 'edit_file', input: { path: 'src/app.ts', search: 'const a = 1;', replace: 'const a = 2;' } } };
		const { controller, panel, store, confirm } = rig({ replies: [[edit], [{ text: 'ok' }]] });
		await controller.handle({ type: 'settings_show' });
		const running = controller.handle({ type: 'send', text: 'Change a' });
		const pending = await until(() => panel.last()?.pending as Approval | undefined, 'the request');
		await controller.handle({ type: 'settings_show' });
		for (const [key, value] of [
			['autoApprove.editFile', true],
			['autoApprove.commands', ['npm test']],
			['anthropic.baseUrl', 'https://x.example'],
			['mittr.environment', 'dev'],
		] as Array<[SettingKey, unknown]>) {
			await set(controller, key, value);
			assert.match(panel.last().settings?.refused?.reason ?? '', /Wait until the reply/, key);
		}
		assert.deepStrictEqual(store!.writes, []);
		assert.strictEqual(confirm.requests.length, 0);
		await set(controller, 'maxSteps', 12);
		assert.deepStrictEqual(store!.writes, [{ key: 'maxSteps', value: 12 }]);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('a reply that starts while the dialog is open stops the write', async () => {
		const confirm = new FakeConfirm('wait');
		const edit: FakeStep = { toolCall: { name: 'edit_file', input: { path: 'src/app.ts', search: 'const a = 1;', replace: 'const a = 2;' } } };
		const { controller, panel, store } = rig({ confirm, replies: [[edit], [{ text: 'ok' }]] });
		await controller.handle({ type: 'settings_show' });
		const change = set(controller, 'autoApprove.editFile', true);
		await until(() => confirm.requests.length === 1, 'the dialog');
		const running = controller.handle({ type: 'send', text: 'Change a' });
		const pending = await until(() => panel.last()?.pending as Approval | undefined, 'the request');
		confirm.reply(true);
		await change;
		assert.deepStrictEqual(store!.writes, []);
		await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		await running;
	});

	test('Manage and the link to all settings open the editor settings, only while the page is open', async () => {
		const { controller, store } = rig();
		await controller.handle({ type: 'settings_open', target: 'mcp' });
		assert.deepStrictEqual(store!.opened, []);
		await controller.handle({ type: 'settings_show' });
		await controller.handle({ type: 'settings_open', target: 'mcp' });
		await controller.handle({ type: 'settings_open', target: 'all' });
		assert.deepStrictEqual(store!.opened, ['mcp', 'all']);
	});

	test('no key, token or secret reaches the state or any message of the page', async () => {
		const { controller, panel, secrets } = rig({ store: new FakeSettingsStore({ maxSteps: 5 }) });
		await secrets.set('mittrCoder.openaiCompatible.apiKey', 'sk-super-secret-value');
		await controller.handle({ type: 'settings_show' });
		await set(controller, 'maxSteps', 9);
		const everything = JSON.stringify(panel.messages);
		assert.doesNotMatch(everything, /sk-super-secret-value|sk-secret-key-1/);
	});
});
