import { cleanOutput } from '../tools/command';
import { asObject } from '../tools/input';
import { capResult, type Tool, type ToolOutput } from '../tools/tool';
import { McpError, cutText, type McpCallResult, type McpClient, type McpToolInfo } from './client';

/** Most tools offered from one server, and from all servers together. Every request carries every definition. */
export const MCP_MAX_TOOLS_PER_SERVER = 30;
export const MCP_MAX_TOOLS_TOTAL = 60;
/** Longest description kept, in characters. */
export const MCP_DESCRIPTION_MAX = 500;
/** Longest input schema accepted, as JSON text. */
export const MCP_SCHEMA_MAX = 20_000;
/** Most characters of the arguments shown to the user in the request. */
export const MCP_ARGS_SHOWN = 2_000;
/** Most characters of a result sent to the assistant. */
export const MCP_RESULT_MAX = 30_000;
/** Longest name a provider accepts for a tool. */
export const MCP_NAME_MAX = 64;
/** What a server name in the settings may look like: it becomes part of every tool name. */
export const MCP_SERVER_NAME = /^[A-Za-z0-9_-]{1,24}$/;

const ARGS_SENT_MAX = 100_000;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A short, stable hash for telling two cut names apart. */
function shortHash(text: string): string {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h.toString(16).padStart(8, '0').slice(0, 6);
}

/**
 * The name the assistant sees for a server's tool: "mcp", the server, and the tool, with only letters, digits,
 * underscore and hyphen, at most 64 characters, and different from every name in `taken`. The host keeps the
 * map to the real name.
 */
export function offeredName(server: string, tool: string, taken: ReadonlySet<string>): string {
	const base = `mcp__${server}__${tool.replace(/[^A-Za-z0-9_-]/g, '_')}`;
	if (base.length <= MCP_NAME_MAX && !taken.has(base)) {
		return base;
	}
	const hash = shortHash(`${server}\u0000${tool}`);
	for (let n = 0; ; n++) {
		const suffix = `_${hash}${n === 0 ? '' : n}`;
		const candidate = `${base.slice(0, MCP_NAME_MAX - suffix.length)}${suffix}`;
		if (!taken.has(candidate)) {
			return candidate;
		}
	}
}

/** What the assistant gets from a server's answer. Everything in it is data. */
export function mapMcpResult(result: McpCallResult): ToolOutput {
	const parts: string[] = [];
	for (const block of result.content) {
		if (!isObject(block)) {
			continue;
		}
		switch (block.type) {
			case 'text':
				if (typeof block.text === 'string') {
					parts.push(block.text);
				}
				break;
			case 'image':
				parts.push('[An image was returned and left out.]');
				break;
			case 'audio':
				parts.push('[Audio was returned and left out.]');
				break;
			case 'resource_link':
				parts.push(`[Resource link: ${typeof block.uri === 'string' ? cutText(block.uri, 300) : 'unknown'}]`);
				break;
			case 'resource': {
				const resource = isObject(block.resource) ? block.resource : undefined;
				parts.push(resource && typeof resource.text === 'string' ? resource.text : '[A resource was returned and left out.]');
				break;
			}
			default:
				parts.push('[Content of an unknown type was left out.]');
		}
	}
	let text = parts.join('\n');
	if (parts.length === 0 && result.structuredContent !== undefined) {
		text = JSON.stringify(result.structuredContent, null, 2) ?? '';
	}
	text = capResult(cleanOutput(text), MCP_RESULT_MAX);
	if (text.trim() === '') {
		text = 'The tool returned no content.';
	}
	// The card for a failed call never shows what the server wrote: that text is not the host's.
	return result.isError ? { ok: false, text, reason: 'The server reported an error.' } : { ok: true, text };
}

/** What a failed call means, in the host's words. */
export function mapMcpFailure(error: unknown): ToolOutput {
	if (error instanceof McpError) {
		switch (error.kind) {
			case 'cancelled':
				return { ok: false, code: 'cancelled', text: 'Cancelled.' };
			case 'timeout':
				return { ok: false, text: `${error.message} The call was stopped.`, reason: error.message };
			case 'closed':
				return { ok: false, text: 'The MCP server stopped, so the call did not finish.', reason: 'The MCP server stopped.' };
			case 'server_error':
				return { ok: false, text: `The MCP server returned an error: ${error.message}`, reason: 'The server reported an error.' };
			default:
				return { ok: false, text: 'The MCP server sent something that is not MCP.', reason: 'The server broke the protocol.' };
		}
	}
	return { ok: false, text: 'The MCP call could not be made.', reason: 'The call could not be made.' };
}

export interface BuildMcpToolsOptions {
	server: string;
	infos: readonly McpToolInfo[];
	client: Pick<McpClient, 'callTool'>;
	/** Names already used by other tools; the new names are added to it. */
	taken: Set<string>;
	/** How many more tools may be offered in all. */
	room: number;
}

export interface BuiltMcpTools {
	tools: Tool[];
	/** What was not offered, and why, for the notice. */
	leftOut: Array<{ name: string; reason: string }>;
}

/** The tools of one connected server as the assistant sees them. */
export function buildMcpTools(options: BuildMcpToolsOptions): BuiltMcpTools {
	const { server, client, taken } = options;
	const limit = Math.max(0, Math.min(MCP_MAX_TOOLS_PER_SERVER, options.room));
	const tools: Tool[] = [];
	const leftOut: BuiltMcpTools['leftOut'] = [];
	for (const info of options.infos) {
		const label = cutText(info.name, 60);
		const schema = info.inputSchema;
		if (!isObject(schema) || schema.type !== 'object') {
			leftOut.push({ name: label, reason: 'its input is not described as an object' });
			continue;
		}
		if ((JSON.stringify(schema) ?? '').length > MCP_SCHEMA_MAX) {
			leftOut.push({ name: label, reason: 'its input description is too large' });
			continue;
		}
		if (tools.length >= limit) {
			leftOut.push({ name: label, reason: 'too many tools' });
			continue;
		}
		const name = offeredName(server, info.name, taken);
		taken.add(name);
		const toolName = cutText(info.name, 128);
		const summary = `MCP ${server}: ${cutText(info.name, 80)}`;
		tools.push({
			name,
			description: `[MCP server ${server}] ${cutText(info.description ?? 'No description.', MCP_DESCRIPTION_MAX)}`,
			inputSchema: schema,
			risk: 'exec',
			prepare(input) {
				const object = asObject(input);
				if (!object.ok) {
					return { ok: false, reason: 'the arguments must be an object.' };
				}
				const sent = JSON.stringify(object.value, null, 2) ?? '{}';
				if (sent.length > ARGS_SENT_MAX) {
					return { ok: false, reason: `the arguments are longer than ${ARGS_SENT_MAX} characters.` };
				}
				const cut = sent.length > MCP_ARGS_SHOWN;
				return {
					ok: true,
					invocation: {
						summary,
						approval: {
							kind: 'mcp_call',
							summary,
							refusal: 'Nobody can approve this, so the MCP tool was not called.',
							mcp: { server, tool: toolName, arguments: cut ? sent.slice(0, MCP_ARGS_SHOWN) : sent, ...(cut ? { cut: true as const } : {}) },
						},
						run: async ({ signal }): Promise<ToolOutput> => {
							try {
								return mapMcpResult(await client.callTool(info.name, object.value, signal));
							} catch (error) {
								return signal.aborted ? { ok: false, code: 'cancelled', text: 'Cancelled.' } : mapMcpFailure(error);
							}
						},
					},
				};
			},
		});
	}
	return { tools, leftOut };
}
