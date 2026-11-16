import { MCP_SERVER_NAME } from '@mittr/core';
import type { Inspected } from './auto-approve';

/** One MCP server the user listed in their own settings. */
export interface McpServerConfig {
	name: string;
	command: string;
	args: string[];
	/** Names of variables to pass from the editor's environment. Values are never stored in a setting. */
	inheritEnv: string[];
}

export interface McpConfig {
	servers: McpServerConfig[];
	/** Entries that were ignored, with the reason in words, so the user can be told. */
	invalid: Array<{ name: string; reason: string }>;
}

/** Most servers that can be listed. */
export const MCP_MAX_SERVERS = 8;
const MAX_COMMAND = 500;
const MAX_ARGS = 50;
const MAX_ARG = 1_000;
const MAX_ENV_NAMES = 20;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const CONTROL = /\p{Cc}/u;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Reads `mittrCoder.mcp.servers` from the user's own level only: a value set in a workspace or a folder is
 * ignored, whatever the editor allowed. Each entry is checked; one that is not valid is left out and named.
 */
export function readMcpConfig(inspect: (key: string) => Inspected | undefined): McpConfig {
	const raw = inspect('mcp.servers')?.globalValue;
	const servers: McpServerConfig[] = [];
	const invalid: McpConfig['invalid'] = [];
	if (!isObject(raw)) {
		return { servers, invalid };
	}
	for (const [name, entry] of Object.entries(raw).sort(([a], [b]) => a.localeCompare(b))) {
		const label = name.replace(/\p{Cc}/gu, ' ').slice(0, 24);
		if (!MCP_SERVER_NAME.test(name)) {
			invalid.push({ name: label, reason: 'a server name may have only letters, digits, underscore and hyphen, up to 24 characters' });
			continue;
		}
		if (servers.length >= MCP_MAX_SERVERS) {
			invalid.push({ name, reason: `at most ${MCP_MAX_SERVERS} servers can be listed` });
			continue;
		}
		if (!isObject(entry) || typeof entry.command !== 'string' || entry.command.trim() === '' || entry.command.length > MAX_COMMAND || CONTROL.test(entry.command)) {
			invalid.push({ name, reason: 'it needs a command of plain text' });
			continue;
		}
		const args = entry.args === undefined ? [] : entry.args;
		if (!Array.isArray(args) || args.length > MAX_ARGS || !args.every((a) => typeof a === 'string' && a.length <= MAX_ARG && !a.includes('\0'))) {
			invalid.push({ name, reason: 'its arguments must be a list of text, at most 50' });
			continue;
		}
		const inherit = entry.inheritEnv === undefined ? [] : entry.inheritEnv;
		if (!Array.isArray(inherit) || inherit.length > MAX_ENV_NAMES || !inherit.every((v) => typeof v === 'string' && ENV_NAME.test(v))) {
			invalid.push({ name, reason: 'inheritEnv must be a list of variable names' });
			continue;
		}
		servers.push({ name, command: entry.command, args: args as string[], inheritEnv: [...new Set(inherit as string[])] });
	}
	return { servers, invalid };
}

/** Whether two entries would start the same process. */
export function sameServer(a: McpServerConfig, b: McpServerConfig): boolean {
	return JSON.stringify([a.command, a.args, a.inheritEnv]) === JSON.stringify([b.command, b.args, b.inheritEnv]);
}
