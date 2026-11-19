import { ToolRegistry, createEditTools, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import { ChatController, CheckpointStore, ConversationStore, FileSystemLister, KeyStore, systemPromptFor, type ControllerDeps, type ResolvedProvider } from '@mittr/host';
import { FakeEditor, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles, MemoryWorkspace } from '@mittr/host/testing';
import type { PendingRequest } from '@mittr/protocol';
import { Renderer } from '../render';

export interface RigOptions {
	split?: boolean;
	color?: boolean;
	onPending?: (pending: PendingRequest, controller: ChatController) => void;
	extra?: Partial<ControllerDeps>;
	files?: Record<string, string>;
	history?: boolean;
	/** Give the controller undo (the checkpoint store) and a workspace that can be changed. */
	changes?: boolean;
	/** Whether the folder is trusted for skills (default true). */
	trusted?: boolean;
}

/** A real controller, a fake provider, and the renderer, with everything printed collected. */
export function rig(replies: FakeStep[][], options: RigOptions = {}) {
	const out: string[] = [];
	const err: string[] = [];
	const files = new FakeFileSystem({ files: options.files ?? { 'src/a.ts': 'export const a = 1;\n' } });
	const workspace = new MemoryWorkspace(options.files ?? { 'src/a.ts': 'export const a = 1;\n' });
	const store = new CheckpointStore(() => 'cp-1');
	const memory = new MemoryFiles();
	const shared = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	let controller!: ChatController;
	const renderer = new Renderer({
		out: { write: (s) => void out.push(s) },
		err: { write: (s) => void err.push(s) },
		split: options.split ?? false,
		color: options.color ?? false,
		onPending: (pending) => options.onPending?.(pending, controller),
		describeSetup: () => 'SETUP-ISSUE',
	});
	let n = 0;
	controller = new ChatController({
		panel: renderer,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(options.changes ? workspace : files)),
		...(options.changes ? { changeTools: createEditTools(store.wrap(workspace)), checkpoints: { store, files: workspace } } : {}),
		mentions: { files: new FileSystemLister(options.changes ? workspace : files), fs: options.changes ? workspace : files },
		skills: { fs: options.changes ? workspace : files, trusted: () => options.trusted ?? true },
		...(options.history ? { history: { store: new ConversationStore(memory), enabled: () => true, trusted: () => true } } : {}),
		workspaceFolder: () => '/work/app',
		systemPrompt: systemPromptFor,
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider: shared, apiKey: 'sk-test-1' }),
		...options.extra,
	});
	return {
		controller,
		renderer,
		shared,
		workspace,
		out: () => out.join(''),
		err: () => err.join(''),
		send: async (text: string) => {
			renderer.expectEcho(text);
			await controller.handle({ type: 'send', text });
		},
	};
}

export const readFile = (path: string): FakeStep => ({ toolCall: { name: 'read_file', input: { path } } });
export const editFile = (path: string, search: string, replace: string): FakeStep => ({ toolCall: { name: 'edit_file', input: { path, search, replace } } });
export const ESC = '\u001B';
