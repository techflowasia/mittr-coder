import * as http from 'http';
import { ToolRegistry, createEditTools, createReadTools } from '@mittr/core';
import { FakeFileSystem, FakeProvider, type FakeStep } from '@mittr/core/testing';
import { ChatController, CheckpointStore, KeyStore, systemPromptFor, type ControllerDeps, type ResolvedProvider } from '@mittr/host';
import { FakeEditor, FakeSecrets, FakeSetup, FakeSettings, MemoryWorkspace } from '@mittr/host/testing';
import { Broadcaster } from '../broadcast';
import { startServer, type RunningServer, type StartOptions } from '../start';

export const KEY = 'sk-SECRET-KEY-FOR-THE-TEST-123';

export interface Rig {
	server: RunningServer;
	controller: ChatController;
	broadcaster: Broadcaster;
	workspace: MemoryWorkspace;
	handled: unknown[];
	logs: string[];
	token: string;
	port: number;
	/** A request with the right token (unless `headers` says otherwise), through `fetch`. */
	api(path: string, init?: { method?: string; body?: string; headers?: Record<string, string>; token?: string | null }): Promise<Response>;
	/** A raw request, so Host, Origin and other headers fetch will not set can be forged. */
	raw(path: string, options?: { method?: string; headers?: Record<string, string>; body?: string }): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }>;
	events(): Promise<Events>;
	post(message: unknown): Promise<Response>;
	close(): Promise<void>;
}

export interface Events {
	messages: Array<Record<string, any>>;
	waitFor(predicate: (m: Record<string, any>) => boolean, what: string, ms?: number): Promise<void>;
	response: Response;
	stop(): void;
}

export async function rig(replies: FakeStep[][], options: { start?: Partial<StartOptions>; extra?: Partial<ControllerDeps>; handle?: (message: unknown) => Promise<void> } = {}): Promise<Rig> {
	const broadcaster = new Broadcaster();
	const files = new FakeFileSystem({ files: { 'src/a.ts': 'export const a = 1;\n' } });
	const workspace = new MemoryWorkspace({ 'src/a.ts': 'export const a = 1;\n' });
	const store = new CheckpointStore(() => 'cp-1');
	const provider = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	let n = 0;
	const controller = new ChatController({
		panel: broadcaster,
		keys: new KeyStore(new FakeSecrets()),
		settings: new FakeSettings({ provider: 'openai-compatible', model: 'm1' }),
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		tools: new ToolRegistry(createReadTools(files)),
		changeTools: createEditTools(store.wrap(workspace)),
		checkpoints: { store, files: workspace },
		workspaceFolder: () => '/work/app',
		systemPrompt: systemPromptFor,
		resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider, apiKey: KEY }),
		...options.extra,
	});
	const handled: unknown[] = [];
	const logs: string[] = [];
	const server = await startServer({
		handle: options.handle ?? (async (message) => (handled.push(message), controller.handle(message))),
		broadcaster,
		log: (line) => logs.push(line),
		...options.start,
	});
	const open: Array<() => void> = [];
	const api: Rig['api'] = (path, init = {}) =>
		fetch(`http://127.0.0.1:${server.port}${path}`, {
			method: init.method ?? 'GET',
			headers: { ...(init.token === null ? {} : { Authorization: `Bearer ${init.token ?? server.token}` }), ...init.headers },
			...(init.body === undefined ? {} : { body: init.body }),
		});
	return {
		server,
		controller,
		broadcaster,
		workspace,
		handled,
		logs,
		token: server.token,
		port: server.port,
		api,
		post: (message) => api('/api/message', { method: 'POST', body: JSON.stringify(message), headers: { 'Content-Type': 'application/json' } }),
		raw: (path, o = {}) =>
			new Promise((resolve, reject) => {
				const req = http.request({ host: '127.0.0.1', port: server.port, path, method: o.method ?? 'GET', headers: { Authorization: `Bearer ${server.token}`, ...o.headers } }, (res) => {
					let body = '';
					res.on('data', (d) => (body += d));
					res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
				});
				req.on('error', reject);
				req.end(o.body);
			}),
		events: async () => {
			const response = await api('/api/events', {});
			const messages: Array<Record<string, any>> = [];
			let cancel = () => undefined as unknown;
			if (response.status === 200 && response.body) {
				const reader = response.body.getReader();
				cancel = () => reader.cancel().catch(() => undefined);
				const decoder = new TextDecoder();
				let buffer = '';
				void (async () => {
					try {
						for (;;) {
							const { done, value } = await reader.read();
							if (done) {
								return;
							}
							buffer += decoder.decode(value, { stream: true });
							let at = buffer.indexOf('\n\n');
							while (at !== -1) {
								const block = buffer.slice(0, at);
								buffer = buffer.slice(at + 2);
								if (block.startsWith('data: ')) {
									messages.push(JSON.parse(block.slice(6)));
								}
								at = buffer.indexOf('\n\n');
							}
						}
					} catch {
						// the stream was ended
					}
				})();
				open.push(() => void reader.cancel().catch(() => undefined));
			}
			return {
				messages,
				response,
				stop: () => void cancel(),
				async waitFor(predicate, what, ms = 4000) {
					const end = Date.now() + ms;
					while (!messages.some(predicate)) {
						if (Date.now() > end) {
							throw new Error(`timed out waiting for ${what}; got ${JSON.stringify(messages.map((m) => m.type)).slice(0, 400)}`);
						}
						await new Promise((r) => setTimeout(r, 10));
					}
				},
			};
		},
		close: async () => {
			open.forEach((stop) => stop());
			await server.close();
		},
	};
}

export const edit: FakeStep = { toolCall: { name: 'edit_file', input: { path: 'src/a.ts', search: 'a = 1', replace: 'a = 2' } } };
export const pendingOf = (m: Record<string, any>) => (m.type === 'state' ? m.state.pending : undefined);
