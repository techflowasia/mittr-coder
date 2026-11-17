import * as assert from 'assert';
import { ToolRegistry, createEditTools, createReadTools } from '@mittr/core';
import { FakeProvider, type FakeStep } from '@mittr/core/testing';
import { CheckpointStore } from '../checkpoints';
import { ChatController } from '../controller';
import { ConversationStore } from '../history-store';
import { KeyStore } from '../keys';
import { systemPromptFor } from '../modes';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';
import { MemoryWorkspace } from './memory-workspace';

/** Folder of saved conversations whose writes can be held open and released, like a slow disk. */
class SlowFiles extends MemoryFiles {
	/** Set before a write: that one write (the next conversation write) waits for it before it lands; later ones do not. */
	hold: Promise<void> | undefined;
	/** Called with the text of each write as it is requested, before it waits. */
	readonly requested: string[] = [];
	override async writeAtomic(name: string, text: string): Promise<void> {
		let wait: Promise<void> | undefined;
		if (name !== 'index.json') {
			this.requested.push(text);
			wait = this.hold;
			this.hold = undefined;
		}
		await wait;
		return super.writeAtomic(name, text);
	}
}

function rig(replies: FakeStep[][]) {
	const panel = new FakePanel();
	const ws = new MemoryWorkspace({ 'src/app.ts': 'const a = 1;\n' });
	const slow = new SlowFiles();
	const store = new CheckpointStore(() => 'cp-1');
	const shared = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	let n = 0;
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(ws)),
		changeTools: createEditTools(store.wrap(ws)),
		workspaceFolder: () => '/work/app',
		systemPrompt: systemPromptFor,
		autoApprove: { settings: () => ({ editFile: true, createFile: true, commands: [] }), trusted: () => true },
		checkpoints: { store, files: ws },
		history: { store: new ConversationStore(slow), enabled: () => true, trusted: () => true },
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: shared, apiKey: 'sk-test-1' }),
	});
	return { controller, panel, ws, slow, shared };
}

const send = (c: ChatController, text: string) => c.handle({ type: 'send', text });
const edit: FakeStep = { toolCall: { name: 'edit_file', input: { path: 'src/app.ts', search: 'a = 1', replace: 'a = 2' } } };
const until = async <T>(read: () => T | undefined | false, what: string, ms = 2000): Promise<T> => {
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
/** Holds the saves, starts a reply, and returns once the panel says it is idle while its save is still pending. */
async function idleWithSavePending(r: ReturnType<typeof rig>, text: string) {
	let release!: () => void;
	r.slow.hold = new Promise<void>((resolve) => (release = resolve));
	const first = send(r.controller, text);
	await until(() => r.panel.states().length > 0 && !r.panel.last().running && r.slow.requested.length === 1, 'idle with the save pending');
	return {
		first,
		release,
	};
}
const stored = (slow: SlowFiles) => [...slow.files.entries()].filter(([name]) => name !== 'index.json').map(([, text]) => text).join('\n');

suite('ChatController: idle means ready', () => {
	test('a message sent as soon as the panel says idle starts a reply, though the last save is still pending', async () => {
		const r = rig([[{ text: 'First answer.' }], [{ text: 'Second answer.' }]]);
		const idle = await idleWithSavePending(r, 'one');
		assert.strictEqual(r.panel.last().running, false);
		const second = send(r.controller, 'two');
		await until(() => r.shared.requests.length === 2, 'the second request');
		idle.release();
		await Promise.all([idle.first, second]);
		assert.strictEqual(r.panel.last().transcript.filter((i) => i.kind === 'message').length, 4);
		assert.match(stored(r.slow), /Second answer\./);
	});

	test('a mode change right after idle is applied, not ignored', async () => {
		const r = rig([[{ text: 'First answer.' }]]);
		const idle = await idleWithSavePending(r, 'one');
		await r.controller.handle({ type: 'set_mode', mode: 'architect' });
		assert.strictEqual(r.panel.last().mode, 'architect');
		idle.release();
		await idle.first;
	});

	test('an undo right after idle is applied, not ignored', async () => {
		const r = rig([[edit], [{ text: 'Changed it.' }]]);
		const idle = await idleWithSavePending(r, 'change it');
		const checkpoint = r.panel.last().checkpoint;
		assert.ok(checkpoint, 'the reply left something to undo');
		assert.strictEqual(r.ws.files.get('src/app.ts'), 'const a = 2;\n');
		await r.controller.handle({ type: 'undo_changes', id: checkpoint.id });
		assert.strictEqual(r.ws.files.get('src/app.ts'), 'const a = 1;\n');
		idle.release();
		await idle.first;
	});

	test('a second send while the first is still being started starts only one reply', async () => {
		const r = rig([[{ text: 'Only answer.' }], [{ text: 'Should not happen.' }]]);
		const a = send(r.controller, 'one');
		const b = send(r.controller, 'two');
		await Promise.all([a, b]);
		assert.strictEqual(r.shared.requests.length, 1);
	});

	test('a message that arrives while a reply is running is still ignored', async () => {
		const r = rig([[{ waitForAbort: true }], [{ text: 'No.' }]]);
		const first = send(r.controller, 'one');
		await until(() => r.panel.states().some((s) => s.running), 'the reply to run');
		await send(r.controller, 'two');
		assert.strictEqual(r.shared.requests.length, 1);
		await r.controller.handle({ type: 'stop' });
		await first;
	});
});

suite('ChatController: saves run in the order requested', () => {
	test('a slow first save cannot overwrite the newer conversation', async () => {
		const r = rig([[{ text: 'First answer.' }], [{ text: 'Second answer.' }]]);
		const idle = await idleWithSavePending(r, 'one');
		const second = send(r.controller, 'two');
		await until(() => r.shared.requests.length === 2, 'the second request');
		idle.release();
		await Promise.all([idle.first, second]);
		assert.strictEqual(r.slow.requested.length, 2, 'two saves were requested');
		assert.ok(!r.slow.requested[0].includes('Second answer.'), 'the first snapshot is the older one');
		assert.match(stored(r.slow), /Second answer\./, 'the newest text is what is stored last');
	});

	test('a save that fails does not stop the next one', async () => {
		const r = rig([[{ text: 'First answer.' }], [{ text: 'Second answer.' }]]);
		r.slow.failWrites = true;
		await send(r.controller, 'one');
		assert.strictEqual(stored(r.slow), '');
		r.slow.failWrites = false;
		await send(r.controller, 'two');
		assert.match(stored(r.slow), /Second answer\./);
	});
});
