import type { McpTransport } from '../mcp/client';

type Message = Record<string, unknown>;

/**
 * A scripted MCP server for tests. It records what the client sends and lets the test answer, push lines, or
 * end the connection. `onMessage` is what the "server" does with each message.
 */
export class FakeMcpTransport implements McpTransport {
	readonly sent: Message[] = [];
	closeCalls = 0;
	onMessage?: (message: Message, transport: FakeMcpTransport) => void;
	private handlers: { onLine(line: string): void; onClose(reason: string): void } | undefined;

	open(handlers: { onLine(line: string): void; onClose(reason: string): void }): void {
		this.handlers = handlers;
	}

	send(line: string): void {
		const message = JSON.parse(line) as Message;
		this.sent.push(message);
		this.onMessage?.(message, this);
	}

	async close(): Promise<void> {
		this.closeCalls += 1;
	}

	/** The server writes one message. */
	push(message: Message): void {
		this.handlers?.onLine(JSON.stringify(message));
	}

	/** The server writes a raw line, valid or not. */
	pushRaw(line: string): void {
		this.handlers?.onLine(line);
	}

	/** The server is gone. */
	end(reason = 'The server stopped.'): void {
		this.handlers?.onClose(reason);
	}

	reply(id: unknown, result: unknown): void {
		this.push({ jsonrpc: '2.0', id, result });
	}

	fail(id: unknown, code: number, message: string, data?: unknown): void {
		this.push({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } });
	}

	methods(): string[] {
		return this.sent.map((m) => String(m.method ?? 'response'));
	}
}

export interface StandardServer {
	/** The revision the server answers the handshake with. */
	version?: string;
	/** Capabilities in the handshake answer. Defaults to tools. */
	capabilities?: Record<string, unknown>;
	/** Pages of tools: the first answers the first list request, and so on. */
	pages?: unknown[][];
	/** Answers a tool call. Return `undefined` to say nothing (the call hangs). */
	call?: (params: Record<string, unknown>) => unknown;
}

/** An `onMessage` that answers the handshake, the tool list in pages, and calls. */
export function standardServer(options: StandardServer = {}): NonNullable<FakeMcpTransport['onMessage']> {
	const pages = options.pages ?? [[]];
	return (message, transport) => {
		const id = message.id;
		if (message.method === 'initialize') {
			transport.reply(id, {
				protocolVersion: options.version ?? '2025-11-25',
				capabilities: options.capabilities ?? { tools: {} },
				serverInfo: { name: 'fake-server', version: '1.0.0' },
			});
		} else if (message.method === 'tools/list') {
			const cursor = (message.params as { cursor?: string } | undefined)?.cursor;
			const index = cursor === undefined ? 0 : Number(cursor);
			const next = index + 1 < pages.length ? { nextCursor: String(index + 1) } : {};
			transport.reply(id, { tools: pages[index] ?? [], ...next });
		} else if (message.method === 'tools/call') {
			const result = options.call?.((message.params ?? {}) as Record<string, unknown>);
			if (result !== undefined) {
				transport.reply(id, result);
			}
		}
	};
}
