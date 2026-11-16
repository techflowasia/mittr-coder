import * as assert from 'assert';
import { SUMMARY_MARKER, ToolRegistry, type Tool } from '@mittr/core';
import { FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PanelState } from '@mittr/protocol';
import { ChatController } from '../controller';
import { ConversationStore } from '../history-store';
import { KeyStore } from '../keys';
import type { ResolvedProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';

/** A tool that returns about 2,000 tokens of text. */
const bigTool: Tool = {
	name: 'big',
	description: 'Returns a lot of text',
	inputSchema: { type: 'object' },
	risk: 'read',
	prepare: () => ({ ok: true, invocation: { summary: 'Big read', run: async () => ({ ok: true, text: 'y'.repeat(8_000) }) } }),
};

function rig(replies: FakeStep[][], settings: Record<string, string | number> = { contextWindow: 4_000 }, withHistory = false) {
	const panel = new FakePanel();
	const memory = new MemoryFiles();
	const store = new ConversationStore(memory);
	let n = 0;
	const provider = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	const controller = new ChatController({
		panel,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1', ...settings }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry([bigTool]),
		...(withHistory ? { history: { store, enabled: () => true, trusted: () => true } } : {}),
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider, apiKey: 'sk-test-1' }),
	});
	return { controller, panel, provider, store, memory };
}

const send = (c: ChatController, text: string) => c.handle({ type: 'send', text });
const notices = (s: PanelState) => s.transcript.flatMap((i) => (i.kind === 'notice' ? [i.text] : []));
const errors = (s: PanelState) => s.transcript.flatMap((i) => (i.kind === 'error' ? [i.text] : []));
const said = (s: PanelState) => s.transcript.flatMap((i) => (i.kind === 'message' ? [`${i.message.role}: ${i.message.content.slice(0, 30)}`] : []));
const cards = (s: PanelState) => s.transcript.flatMap((i) => (i.kind === 'tool' ? [`${i.summary}:${i.state}`] : []));
const long = (n: number) => `${'w'.repeat(n)}`;
const until = async (read: () => boolean, what: string): Promise<void> => {
	const end = Date.now() + 1500;
	while (!read()) {
		if (Date.now() > end) {
			throw new Error(`timed out waiting for ${what}`);
		}
		await new Promise((r) => setTimeout(r, 5));
	}
};

/** Two turns that each read a 2,000-token result: the second request of the second turn passes 75% of 4,000. */
const readTwice = (): FakeStep[][] => [[{ toolCall: { name: 'big' } }], [{ text: 'first done' }], [{ toolCall: { name: 'big' } }], [{ text: 'second done' }]];

suite('ChatController condensing', () => {
	test('old results are shortened with a notice that says how much, and the chat keeps every message and card', async () => {
		const { controller, panel, provider } = rig(readTwice());
		await send(controller, 'first');
		assert.deepStrictEqual(notices(panel.last()), []);
		await send(controller, 'second');
		const [notice] = notices(panel.last());
		assert.match(notice, /1 old tool result was shortened/);
		assert.match(notice, /of 4,000 tokens/);
		assert.match(notice, /→/);
		assert.doesNotMatch(notice, /summarized/);
		assert.deepStrictEqual(said(panel.last()), ['user: first', 'assistant: first done', 'user: second', 'assistant: second done']);
		assert.deepStrictEqual(cards(panel.last()), ['Big read:done', 'Big read:done']);
		const sent = provider.requests[3].messages.filter((m) => m.role === 'tool');
		assert.match(sent[0].content, /^\[Result removed to save space: 8000 characters\.\]$/);
		assert.strictEqual(sent[1].content.length, 8_000, 'the latest result is whole');
	});

	test('a summary is announced with the extra request, and later turns send the condensed conversation', async () => {
		const { controller, panel, provider } = rig([[{ text: 'one' }], [{ text: 'THE SUMMARY' }], [{ text: 'two' }], [{ text: 'three' }]]);
		await send(controller, `first ${long(10_000)}`);
		assert.deepStrictEqual(notices(panel.last()), []);
		await send(controller, `second ${long(10_000)}`);
		const [notice] = notices(panel.last());
		assert.match(notice, /2 earlier messages were summarized \(this used one extra request to the model\)/);
		assert.strictEqual(provider.requests.length, 3, 'one extra request for the summary');
		assert.strictEqual('tools' in provider.requests[1], false);
		assert.deepStrictEqual(said(panel.last()).map((m) => m.split(':')[0]), ['user', 'assistant', 'user', 'assistant'], 'nothing disappears from the screen');
		await send(controller, 'third');
		const later = provider.requests[3].messages;
		assert.ok(later[0].content.startsWith(SUMMARY_MARKER) && later[0].content.includes('THE SUMMARY'));
		assert.ok(!later.some((m) => m.content.startsWith('first ')), 'the original first message is no longer sent');
	});

	test('a conversation that cannot fit ends with a plain message and sends nothing', async () => {
		const { controller, panel, provider } = rig([[{ text: 'unused' }]]);
		await send(controller, long(20_000));
		assert.strictEqual(provider.requests.length, 0);
		const [message] = errors(panel.last());
		assert.match(message, /too long for the context window \(about \d+ of 4000 tokens\)/);
		assert.match(message, /Start a new chat, or raise mittrCoder\.contextWindow/);
		assert.strictEqual(panel.last().running, false);
		assert.deepStrictEqual(said(panel.last()).map((m) => m.split(':')[0]), ['user'], 'the user can still read their message');
	});

	test('Stop while the summary is written ends the turn with no error and no notice', async () => {
		const { controller, panel, provider } = rig([[{ text: 'one' }], [{ waitForAbort: true }]]);
		await send(controller, `first ${long(10_000)}`);
		const running = send(controller, `second ${long(10_000)}`);
		await until(() => provider.requests.length === 2, 'the summary request');
		await controller.handle({ type: 'stop' });
		await running;
		assert.deepStrictEqual(errors(panel.last()), []);
		assert.deepStrictEqual(notices(panel.last()), []);
		assert.strictEqual(panel.last().running, false);
	});

	test('a larger window, or a value that is not valid, decides what is condensed: nothing at 1,000,000, the default at 100', async () => {
		for (const [value, condenses] of [[1_000_000, false], [100, false], [4_000, true]] as const) {
			const { controller, panel } = rig(readTwice(), { contextWindow: value });
			await send(controller, 'first');
			await send(controller, 'second');
			assert.strictEqual(notices(panel.last()).length > 0, condenses, `contextWindow ${value}`);
		}
	});

	test('with history on, the saved conversation holds the condensed history and the full transcript', async () => {
		const { controller, store, memory } = rig([[{ text: 'one' }], [{ text: 'THE SUMMARY' }], [{ text: 'two' }]], { contextWindow: 4_000 }, true);
		await send(controller, `first ${long(10_000)}`);
		await send(controller, `second ${long(10_000)}`);
		const [entry] = await store.list();
		const saved = await store.load(entry.id);
		assert.ok(saved.ok);
		assert.ok(saved.ok && saved.value.history[0].content.startsWith(SUMMARY_MARKER));
		assert.ok(saved.ok && saved.value.transcript.filter((i) => i.kind === 'message').length === 4);
		assert.ok(saved.ok && saved.value.transcript.some((i) => i.kind === 'notice' && /summarized/.test(i.text)));
		assert.ok(!JSON.stringify([...memory.files.values()]).includes('sk-test-1'));
	});

	test('a failed summary is announced as such and the turn goes on when it still fits', async () => {
		const { controller, panel } = rig([[{ text: 'one' }], [{ error: new Error('network down') }], [{ text: 'two' }]]);
		await send(controller, `first ${long(6_100)}`);
		await send(controller, `second ${long(6_100)}`);
		const [notice] = notices(panel.last());
		assert.match(notice, /could not be summarized because the summary request failed/);
		assert.deepStrictEqual(errors(panel.last()), [], 'a request that fits is still sent, and it succeeded');
	});
});
