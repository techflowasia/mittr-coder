/**
 * A small client for MCP (Model Context Protocol) servers over a line transport. It speaks the initialize
 * handshake of protocol revision 2025-11-25 (and accepts a server that answers with an earlier revision whose
 * tool messages are the same). It asks for nothing from the host and offers the server nothing: no
 * capabilities are advertised, a request from the server is refused, and notifications are ignored.
 * No `vscode`, no process handling: the host supplies the transport.
 */

/** The revision this client speaks. */
export const MCP_PROTOCOL_VERSION = '2025-11-25';
/** Revisions a server may answer with: the messages this client uses are the same in all of them. */
export const MCP_ACCEPTED_VERSIONS: readonly string[] = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/** Time allowed for the handshake and the tool list together. */
export const MCP_HANDSHAKE_MS = 20_000;
/** Time allowed for one tool call. */
export const MCP_CALL_MS = 120_000;
/** The longest line accepted from a server. */
export const MCP_MAX_LINE = 1_000_000;
/** Lines that are not valid messages before the server is given up on. */
export const MCP_MAX_BAD_LINES = 20;
/** Most pages of the tool list that are followed, and most tools kept. */
const MAX_LIST_PAGES = 10;
const MAX_LISTED_TOOLS = 500;

/** The channel to one server: one message per line, in both directions. The host owns the process behind it. */
export interface McpTransport {
	/** Starts delivering. `onLine` gets each line the server wrote; `onClose` is called once when the server is gone. */
	open(handlers: { onLine(line: string): void; onClose(reason: string): void }): void;
	/** Sends one message. The transport adds the line break. */
	send(line: string): void;
	/** Ends the connection: closing input first, then stopping the process if it does not end. */
	close(): Promise<void>;
}

export type McpErrorKind = 'unsupported_revision' | 'handshake_failed' | 'timeout' | 'cancelled' | 'closed' | 'server_error' | 'protocol';

/** A failure with words that can be shown to the user as they are. Never carries text a server wrote, except `server_error`. */
export class McpError extends Error {
	constructor(
		readonly kind: McpErrorKind,
		message: string
	) {
		super(message);
		this.name = 'McpError';
	}
}

/** One tool as a server listed it, checked only for its shape. Everything in it is untrusted. */
export interface McpToolInfo {
	name: string;
	description?: string;
	inputSchema?: unknown;
}

export interface McpCallResult {
	/** Content blocks as the server sent them. */
	content: unknown[];
	isError: boolean;
	structuredContent?: unknown;
}

export interface McpConnection {
	/** The version the server answered with. */
	version: string;
	tools: McpToolInfo[];
}

interface Pending {
	resolve(value: unknown): void;
	reject(error: McpError): void;
	timer: ReturnType<typeof setTimeout>;
	cleanup(): void;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export class McpClient {
	private nextId = 1;
	private readonly pending = new Map<number, Pending>();
	private badLines = 0;
	private closed = false;
	private readonly closeListeners: Array<(reason: string) => void> = [];

	constructor(
		private readonly transport: McpTransport,
		private readonly info: { name: string; version: string } = { name: 'mittr-coder', version: '0.0.0' }
	) {}

	get isOpen(): boolean {
		return !this.closed;
	}

	/** Called once when the connection ends, with words for the user. */
	onClose(listener: (reason: string) => void): void {
		this.closeListeners.push(listener);
	}

	/** The handshake and the tool list, within `MCP_HANDSHAKE_MS` in all. Ends the connection when it fails. */
	async connect(handshakeMs: number = MCP_HANDSHAKE_MS): Promise<McpConnection> {
		this.transport.open({ onLine: (line) => this.receive(line), onClose: (reason) => this.fail(reason) });
		const deadline = Date.now() + handshakeMs;
		const left = () => Math.max(1, deadline - Date.now());
		try {
			const init = await this.request('initialize', {
				protocolVersion: MCP_PROTOCOL_VERSION,
				capabilities: {},
				clientInfo: this.info,
			}, { timeoutMs: left(), cancellable: false }).catch((error: unknown) => {
				// Any other rejection of the handshake: the server may speak only a newer revision.
				if (error instanceof McpError && error.kind === 'server_error') {
					throw new McpError('handshake_failed', `The server rejected the handshake. It may need a newer MCP revision than this client speaks (${MCP_PROTOCOL_VERSION}).`);
				}
				throw error;
			});
			if (!isObject(init) || typeof init.protocolVersion !== 'string') {
				throw new McpError('handshake_failed', 'The server answered the handshake in a way that is not MCP.');
			}
			if (!MCP_ACCEPTED_VERSIONS.includes(init.protocolVersion)) {
				throw new McpError('unsupported_revision', `The server speaks MCP revision ${cutText(init.protocolVersion, 20)}, which this client does not support.`);
			}
			this.notify('notifications/initialized');
			const capabilities = isObject(init.capabilities) ? init.capabilities : {};
			const tools = capabilities.tools === undefined ? [] : await this.listTools(left);
			return { version: init.protocolVersion, tools };
		} catch (error) {
			const failure = error instanceof McpError ? error : new McpError('protocol', 'The server could not be used.');
			void this.close();
			throw failure;
		}
	}

	private async listTools(left: () => number): Promise<McpToolInfo[]> {
		const tools: McpToolInfo[] = [];
		let cursor: string | undefined;
		for (let page = 0; page < MAX_LIST_PAGES; page++) {
			const result = await this.request('tools/list', cursor === undefined ? {} : { cursor }, { timeoutMs: left(), cancellable: true });
			if (!isObject(result) || !Array.isArray(result.tools)) {
				throw new McpError('protocol', 'The server sent a tool list that is not MCP.');
			}
			for (const raw of result.tools) {
				if (isObject(raw) && typeof raw.name === 'string' && raw.name.length >= 1 && raw.name.length <= 128 && tools.length < MAX_LISTED_TOOLS) {
					tools.push({
						name: raw.name,
						...(typeof raw.description === 'string' ? { description: raw.description } : {}),
						...(raw.inputSchema === undefined ? {} : { inputSchema: raw.inputSchema }),
					});
				}
			}
			cursor = typeof result.nextCursor === 'string' && result.nextCursor !== '' ? result.nextCursor : undefined;
			if (cursor === undefined) {
				break;
			}
		}
		return tools;
	}

	/** Calls one tool. A late answer after a timeout or a stop is ignored. */
	async callTool(name: string, args: Record<string, unknown>, signal: AbortSignal, timeoutMs: number = MCP_CALL_MS): Promise<McpCallResult> {
		const result = await this.request('tools/call', { name, arguments: args }, { timeoutMs, signal, cancellable: true });
		if (!isObject(result) || !Array.isArray(result.content ?? [])) {
			throw new McpError('protocol', 'The server sent a result that is not MCP.');
		}
		return {
			content: (result.content as unknown[] | undefined) ?? [],
			isError: result.isError === true,
			...(result.structuredContent === undefined ? {} : { structuredContent: result.structuredContent }),
		};
	}

	/** Ends the connection: pending calls fail, and the transport closes the server. Safe to call twice. */
	async close(): Promise<void> {
		this.fail('The connection was closed.', false);
		await this.transport.close();
	}

	private request(method: string, params: unknown, options: { timeoutMs: number; signal?: AbortSignal; cancellable: boolean }): Promise<unknown> {
		if (this.closed) {
			return Promise.reject(new McpError('closed', 'The server is not running.'));
		}
		if (options.signal?.aborted) {
			return Promise.reject(new McpError('cancelled', 'Cancelled.'));
		}
		const id = this.nextId++;
		return new Promise<unknown>((resolve, reject) => {
			const stop = (error: McpError, why: string) => {
				if (this.pending.delete(id)) {
					clearTimeout(entry.timer);
					entry.cleanup();
					// The server is told to stop working on it; whatever it still sends for it is ignored.
					if (options.cancellable && !this.closed) {
						this.notify('notifications/cancelled', { requestId: id, reason: why });
					}
					reject(error);
				}
			};
			const onAbort = () => stop(new McpError('cancelled', 'Cancelled.'), 'The user stopped the request.');
			const entry: Pending = {
				resolve,
				reject,
				timer: setTimeout(() => stop(new McpError('timeout', `The server did not answer within ${Math.round(options.timeoutMs / 1000)} seconds.`), 'The request timed out.'), options.timeoutMs),
				cleanup: () => options.signal?.removeEventListener('abort', onAbort),
			};
			options.signal?.addEventListener('abort', onAbort, { once: true });
			this.pending.set(id, entry);
			this.transport.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
		});
	}

	private notify(method: string, params?: unknown): void {
		this.transport.send(JSON.stringify({ jsonrpc: '2.0', method, ...(params === undefined ? {} : { params }) }));
	}

	private receive(line: string): void {
		if (this.closed) {
			return;
		}
		if (line.length > MCP_MAX_LINE) {
			this.fail('The server wrote a message that is far too long, so it was stopped.');
			return;
		}
		if (line.trim() === '') {
			return;
		}
		let message: unknown;
		try {
			message = JSON.parse(line);
		} catch {
			this.bad();
			return;
		}
		if (!isObject(message) || message.jsonrpc !== '2.0') {
			this.bad();
			return;
		}
		if (typeof message.method === 'string') {
			// The server asks for something. We advertised nothing, so every request is refused, except a ping.
			if (message.id !== undefined && message.id !== null) {
				const reply = message.method === 'ping' ? { result: {} } : { error: { code: -32601, message: 'Method not found' } };
				this.transport.send(JSON.stringify({ jsonrpc: '2.0', id: message.id, ...reply }));
			}
			return;
		}
		const id = message.id;
		if (typeof id !== 'number' || (!('result' in message) && !isObject(message.error))) {
			this.bad();
			return;
		}
		const entry = this.pending.get(id);
		if (!entry) {
			return; // an answer to a request that already ended
		}
		this.pending.delete(id);
		clearTimeout(entry.timer);
		entry.cleanup();
		if (isObject(message.error)) {
			entry.reject(failureFor(message.error));
		} else {
			entry.resolve(message.result);
		}
	}

	private bad(): void {
		this.badLines += 1;
		if (this.badLines >= MCP_MAX_BAD_LINES) {
			this.fail('The server wrote text that is not MCP to its output, so it was stopped.');
		}
	}

	private fail(reason: string, notifyListeners = true): void {
		if (this.closed) {
			return;
		}
		this.closed = true;
		for (const [id, entry] of [...this.pending]) {
			this.pending.delete(id);
			clearTimeout(entry.timer);
			entry.cleanup();
			entry.reject(new McpError('closed', reason));
		}
		if (notifyListeners) {
			for (const listener of this.closeListeners) {
				listener(reason);
			}
			void this.transport.close();
		}
	}
}

/** What a server's JSON-RPC error means for the user, in words that do not repeat server text except in a call's own error. */
function failureFor(error: Record<string, unknown>): McpError {
	const message = typeof error.message === 'string' ? cutText(error.message, 300) : 'The server reported an error.';
	const data = isObject(error.data) ? error.data : undefined;
	const supported = data && Array.isArray(data.supported) ? data.supported.filter((v): v is string => typeof v === 'string') : undefined;
	if (supported && supported.length > 0 && !supported.some((v) => MCP_ACCEPTED_VERSIONS.includes(v))) {
		return new McpError('unsupported_revision', 'The server needs a newer MCP revision than this client speaks.');
	}
	return new McpError('server_error', message);
}

/** Cuts text for a message; control characters become spaces. */
export function cutText(text: string, max: number): string {
	const flat = text.replace(/\p{Cc}/gu, ' ');
	return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}
