import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';
import { ChatController } from '../controller';
import { ConversationStore, type StoredConversation } from '../history-store';
import { KeyStore } from '../keys';
import { FakeFileSystem } from '@mittr/core/testing';
import { ToolRegistry, createReadTools } from '@mittr/core';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import type { ResolvedProvider } from '../provider-factory';

const makeController = (panel: FakePanel, store: ConversationStore, trusted = true, restoreLatest = true) => new ChatController({
	panel,
	keys: new KeyStore(new FakeSecrets()),
	settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
	editor: new FakeEditor(), setup: new FakeSetup(),
	newId: () => 'new-id',
	tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))),
	systemPrompt: TOOL_SYSTEM_PROMPT,
	history: { store, enabled: () => true, trusted: () => trusted, restoreLatest },
	resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: false, error: 'unused' }),
});

describe('latest conversation restoration', () => {
	it('restores the newest valid saved conversation without creating an empty index', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		const first: StoredConversation = { version: 1, id: 'first', createdAt: 1, updatedAt: 1, title: 'First', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'first question' } }] };
		const second: StoredConversation = { version: 1, id: 'second', createdAt: 2, updatedAt: 2, title: 'Second', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u2', role: 'user', content: 'second question' } }] };
		await store.save(first);
		await store.save(second);
		const panel = new FakePanel();
		const controller = makeController(panel, store);
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual(panel.last().transcript.map((item) => item.kind === 'message' ? item.message.content : ''), ['second question']);
	});

	it('falls back to the next valid conversation when the newest saved file is invalid', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'older', createdAt: 1, updatedAt: 1, title: 'Older', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'older question' } }] });
		await store.save({ version: 1, id: 'newer', createdAt: 2, updatedAt: 2, title: 'Newer', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u2', role: 'user', content: 'newer question' } }] });
		files.files.set('newer.json', '{ broken');
		const panel = new FakePanel();
		const controller = makeController(panel, store);
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual(panel.last().transcript.map((item) => item.kind === 'message' ? item.message.content : ''), ['older question']);
	});

	it('leaves the initial conversation intact when listing history throws', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore({
			read: (name, maxBytes) => files.read(name, maxBytes),
			writeAtomic: (name, text) => files.writeAtomic(name, text),
			remove: (name) => files.remove(name),
			list: async () => { throw new Error('store unavailable'); },
		});
		const panel = new FakePanel();
		const controller = makeController(panel, store);
		await assert.doesNotReject(controller.handle({ type: 'ready' }));
		assert.deepStrictEqual(panel.last().transcript, []);
	});

	it('starts empty and reads no saved conversation when the host does not ask for restoration', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		await store.save({ version: 1, id: 'saved', createdAt: 1, updatedAt: 1, title: 'Saved', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'saved question' } }] });
		const reads: string[] = [];
		const read = files.read.bind(files);
		files.read = async (name, maxBytes) => { reads.push(name); return read(name, maxBytes); };
		const panel = new FakePanel();
		const controller = makeController(panel, store, true, false);
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual(panel.last().transcript, []);
		assert.deepStrictEqual(reads, [], 'no saved conversation or index is read at start');
	});

	it('does not create a history index when starting with empty history', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		const panel = new FakePanel();
		const controller = makeController(panel, store);
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual([...files.files.keys()], []);
	});
});
