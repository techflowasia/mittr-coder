import { MCP_MAX_TOOLS_TOTAL, McpClient, McpError, buildMcpTools, type McpTransport, type Tool } from '@mittr/core';
import { sameServer, type McpConfig, type McpServerConfig } from './mcp-config';
import { StdioMcpTransport, serverEnvironment } from './node-mcp-transport';

/** How long a server that failed to start is left alone before the next turn tries it again. */
const RETRY_AFTER_MS = 60_000;
/** Most tool names listed in the notice that a server connected. */
const NAMES_SHOWN = 10;

export interface McpHostDeps {
	/** The user's own list of servers, read when asked. */
	config: () => McpConfig;
	/** Whether the workspace is trusted. Asked every time. */
	trusted: () => boolean;
	workspaceFolder: () => string | undefined;
	/** The editor's environment: only an allow-list and the names an entry lists are passed on. */
	env: NodeJS.ProcessEnv;
	/** Servers are started only where processes can be (macOS and Linux). */
	platformSupported: boolean;
	/** Replaceable in tests. */
	makeTransport?: (server: McpServerConfig, cwd: string, env: Record<string, string>) => McpTransport;
	now?: () => number;
	log?: (message: string) => void;
}

interface Running {
	config: McpServerConfig;
	client: McpClient;
	tools: Tool[];
}

export interface McpPrepared {
	/** The tools of the servers that are running now. */
	tools: Tool[];
	/** What the user should be told, in order. */
	notices: string[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Starts, reuses, restarts and stops the user's MCP servers, and builds the tools they offer. A server is started
 * only in a trusted workspace, when a Code turn needs it, and lives until its entry changes or goes, it exits, or
 * the host is disposed. Nothing here ever asks the user: asking is done for each call by the approval flow.
 */
export class McpHost {
	private readonly running = new Map<string, Running>();
	/** Servers that failed to start: when to try again, and what was said, so the notice is not repeated. */
	private readonly failed = new Map<string, { config: McpServerConfig; retryAt: number; said: string }>();
	private readonly told = new Set<string>();
	private readonly late: string[] = [];

	constructor(private readonly deps: McpHostDeps) {}

	async prepare(): Promise<McpPrepared> {
		const notices: string[] = [];
		const cwd = this.deps.workspaceFolder();
		if (!this.deps.platformSupported || !this.deps.trusted() || !cwd) {
			await this.stopAll();
			return { tools: [], notices };
		}
		const config = this.deps.config();
		for (const bad of config.invalid) {
			const text = `MCP server "${bad.name}" is ignored: ${bad.reason}.`;
			if (!this.told.has(text)) {
				this.told.add(text);
				notices.push(text);
			}
		}
		// Servers that were removed or changed stop; one that exited on its own is started again below.
		const wanted = new Map(config.servers.map((s) => [s.name, s] as const));
		for (const [name, running] of [...this.running]) {
			const entry = wanted.get(name);
			if (!entry || !sameServer(entry, running.config) || !running.client.isOpen) {
				this.running.delete(name);
				void running.client.close();
			}
		}
		for (const name of [...this.failed.keys()]) {
			const entry = wanted.get(name);
			if (!entry || !sameServer(entry, this.failed.get(name)!.config)) {
				this.failed.delete(name);
			}
		}
		notices.push(...this.late.splice(0));
		const now = (this.deps.now ?? Date.now)();
		const tools: Tool[] = [];
		for (const server of config.servers) {
			let running = this.running.get(server.name);
			if (!running) {
				const failure = this.failed.get(server.name);
				if (failure && now < failure.retryAt) {
					continue;
				}
				const started = await this.start(server, cwd, notices);
				if (!started) {
					continue;
				}
				running = started;
			}
			tools.push(...running.tools);
		}
		return { tools, notices };
	}

	async dispose(): Promise<void> {
		await this.stopAll();
	}

	private async stopAll(): Promise<void> {
		const all = [...this.running.values()];
		this.running.clear();
		await Promise.all(all.map((r) => r.client.close()));
	}

	private async start(server: McpServerConfig, cwd: string, notices: string[]): Promise<Running | undefined> {
		const env = serverEnvironment(this.deps.env, server.inheritEnv);
		const transport = this.deps.makeTransport?.(server, cwd, env) ?? new StdioMcpTransport({ command: server.command, args: server.args, cwd, env });
		const client = new McpClient(transport);
		try {
			const connection = await client.connect();
			const used = new Set([...this.running.values()].flatMap((r) => r.tools.map((t) => t.name)));
			const room = MCP_MAX_TOOLS_TOTAL - used.size;
			const built = buildMcpTools({ server: server.name, infos: connection.tools, client, taken: used, room });
			const running: Running = { config: server, client, tools: built.tools };
			this.running.set(server.name, running);
			this.failed.delete(server.name);
			client.onClose((reason) => {
				if (this.running.get(server.name)?.client === client) {
					this.running.delete(server.name);
					this.late.push(`MCP server "${server.name}" stopped: ${reason}`);
					this.deps.log?.(`MCP server ${server.name} stopped`);
				}
			});
			const names = built.tools.map((t) => t.name);
			notices.push(
				`MCP server "${server.name}" connected: ${plural(names.length, 'tool', 'tools')}${names.length ? ` (${names.slice(0, NAMES_SHOWN).join(', ')}${names.length > NAMES_SHOWN ? `, and ${names.length - NAMES_SHOWN} more` : ''})` : ''}.`
			);
			if (built.leftOut.length > 0) {
				const shown = built.leftOut.slice(0, 5).map((l) => `${l.name} (${l.reason})`);
				notices.push(`MCP server "${server.name}": ${plural(built.leftOut.length, 'tool was', 'tools were')} left out: ${shown.join('; ')}${built.leftOut.length > 5 ? `; and ${built.leftOut.length - 5} more` : ''}.`);
			}
			this.deps.log?.(`MCP server ${server.name} connected with ${names.length} tools`);
			return running;
		} catch (error) {
			const reason = error instanceof McpError ? error.message : 'The server could not be used.';
			const text = `MCP server "${server.name}" could not be used: ${reason}`;
			const last = this.failed.get(server.name);
			this.failed.set(server.name, { config: server, retryAt: (this.deps.now ?? Date.now)() + RETRY_AFTER_MS, said: text });
			if (last?.said !== text) {
				notices.push(text);
			}
			this.deps.log?.(`MCP server ${server.name} failed`);
			return undefined;
		}
	}
}
