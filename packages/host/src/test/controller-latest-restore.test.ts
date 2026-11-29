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

describe('latest conversation restoration', () => {
	it('restores the newest valid saved conversation without creating an empty index', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		const first: StoredConversation = { version: 1, id: 'first', createdAt: 1, updatedAt: 1, title: 'First', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'first question' } }] };
		const second: StoredConversation = { version: 1, id: 'second', createdAt: 2, updatedAt: 2, title: 'Second', mode: 'code', history: [], transcript: [{ kind: 'message', message: { id: 'u2', role: 'user', content: 'second question' } }] };
		await store.save(first);
		await store.save(second);
		const panel = new FakePanel();
		const controller = new ChatController({
			panel,
			keys: new KeyStore(new FakeSecrets()),
			settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
			editor: new FakeEditor(), setup: new FakeSetup(),
			newId: () => 'new-id',
			tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))),
			systemPrompt: TOOL_SYSTEM_PROMPT,
			history: { store, enabled: () => true, trusted: () => true },
			resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: false, error: 'unused' }),
		});
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual(panel.last().transcript.map((item) => item.kind === 'message' ? item.message.content : ''), ['second question']);
	});

	it('does not create a history index when starting with empty history', async () => {
		const files = new MemoryFiles();
		const store = new ConversationStore(files);
		const panel = new FakePanel();
		const controller = new ChatController({
			panel,
			keys: new KeyStore(new FakeSecrets()),
			settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
			editor: new FakeEditor(), setup: new FakeSetup(),
			newId: () => 'new-id',
			tools: new ToolRegistry(createReadTools(new FakeFileSystem({ files: {} }))),
			systemPrompt: TOOL_SYSTEM_PROMPT,
			history: { store, enabled: () => true, trusted: () => true },
			resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: false, error: 'unused' }),
		});
		await controller.handle({ type: 'ready' });
		assert.deepStrictEqual([...files.files.keys()], []);
	});
});
