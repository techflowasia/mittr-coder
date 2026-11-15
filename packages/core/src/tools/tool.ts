import type { ApprovalKind, ToolCall, ToolResultCode, ToolRisk } from '@mittr/protocol';
import type { ToolDefinition } from '../provider';

/** What a tool is given when it runs. */
export interface ToolContext {
	signal: AbortSignal;
	/** The id of the call being run, so a host can tie a request to the call's card. */
	callId: string;
	/** True only when the user approved this exact call. A tool that needs approval refuses to act without it. */
	approved?: boolean;
}

/** What the loop passes to `PreparedCall.run`; the call id is filled in from the call itself. */
export interface CallRunOptions {
	signal: AbortSignal;
	approved?: boolean;
}

/** A call that must not run until the user says yes. Decided per call, from its input. */
export interface ApprovalNeed {
	kind: ApprovalKind;
	/** Short description of what would happen, shown to the user. Written by the tool, not the assistant. */
	summary: string;
	/** The file the request is about, relative to the workspace. */
	path?: string;
	/** What the assistant is told when there is nobody to ask. */
	refusal: string;
}

/** What a tool run produced. `text` goes back to the model. */
export interface ToolOutput {
	ok: boolean;
	text: string;
	/** Lets a UI tell a refusal or a cancellation from an ordinary failure. */
	code?: ToolResultCode;
}

/** A call whose input passed validation, bound to what it will do. */
export interface Invocation {
	/** Short human-readable description for the UI, for example "Read src/app.ts". */
	summary: string;
	/** Present when this call needs the user's approval before it runs. */
	approval?: ApprovalNeed;
	run(context: ToolContext): Promise<ToolOutput>;
}

export type Preparation = { ok: true; invocation: Invocation } | { ok: false; reason: string };

export interface Tool {
	name: string;
	description: string;
	/** JSON Schema for the input, shown to the model. */
	inputSchema: Record<string, unknown>;
	risk: ToolRisk;
	/** Validates the model's input by hand and binds it. Never throws. */
	prepare(input: unknown): Preparation;
}

/** The tools a host offers, by name. */
export class ToolRegistry {
	private readonly byName = new Map<string, Tool>();

	constructor(tools: Tool[] = []) {
		for (const tool of tools) {
			if (this.byName.has(tool.name)) {
				throw new Error(`Tool "${tool.name}" is registered twice.`);
			}
			this.byName.set(tool.name, tool);
		}
	}

	get size(): number {
		return this.byName.size;
	}

	get(name: string): Tool | undefined {
		return this.byName.get(name);
	}

	/** A new registry with one more tool. This registry is left as it is. */
	extend(tool: Tool): ToolRegistry {
		return new ToolRegistry([...this.byName.values(), tool]);
	}

	names(): string[] {
		return [...this.byName.keys()];
	}

	/** What to offer the provider. */
	definitions(): ToolDefinition[] {
		return [...this.byName.values()].map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
	}
}

/**
 * The most text of one tool result that is sent to the model, whatever the tool produced. A safety net kept
 * above each tool's own cap so a tool's "how to read on" note is never the part that gets cut.
 */
export const MAX_TOOL_RESULT_CHARS = 120_000;

/** Cuts text to `max` characters on a line boundary when possible and says so. */
export function capResult(text: string, max = MAX_TOOL_RESULT_CHARS): string {
	if (text.length <= max) {
		return text;
	}
	const cut = text.slice(0, max);
	const lastNewline = cut.lastIndexOf('\n');
	const kept = lastNewline > 0 ? cut.slice(0, lastNewline) : cut;
	return `${kept}\n[Result cut at ${max} characters.]`;
}

export interface PreparedCall {
	summary: string;
	/** How far the tool reaches; undefined for a call that never reached a tool. */
	risk?: ToolRisk;
	/** Present when the user must approve this call before `run` is used with `approved: true`. */
	approval?: ApprovalNeed;
	/** Never throws: failures, unknown tools, invalid input, and cancellation all come back as outputs. */
	run(options: CallRunOptions): Promise<ToolOutput>;
}

/**
 * Turns the model's request into something the loop can announce and run. An unknown tool and invalid input
 * become failed outputs without running anything; a tool that throws becomes a failed output; a tool that
 * ends because the caller cancelled becomes a cancelled output; and every output is size-capped.
 */
export function prepareCall(registry: ToolRegistry, call: ToolCall): PreparedCall {
	const tool = registry.get(call.name);
	if (!tool) {
		const names = registry.names();
		const available = names.length > 0 ? ` Available tools: ${names.join(', ')}.` : ' No tools are available.';
		return failed(`Use ${call.name}`, `Unknown tool "${call.name}".${available}`);
	}
	const prepared = tool.prepare(call.input);
	if (!prepared.ok) {
		return failed(`Use ${call.name}`, `Invalid input for ${call.name}: ${prepared.reason}`);
	}
	const { invocation } = prepared;
	return {
		summary: invocation.summary,
		risk: tool.risk,
		...(invocation.approval ? { approval: invocation.approval } : {}),
		async run(options) {
			const context: ToolContext = { signal: options.signal, callId: call.id, approved: options.approved };
			if (context.signal.aborted) {
				return cancelled();
			}
			// A tool that ignores the signal (a read of a pipe, a dead network drive) must not hold the turn hostage:
			// the call ends as cancelled the moment the caller cancels, and whatever the tool does after that is dropped.
			let onAbort: (() => void) | undefined;
			const aborted = new Promise<'aborted'>((resolve) => {
				onAbort = () => resolve('aborted');
				context.signal.addEventListener('abort', onAbort, { once: true });
			});
			try {
				const pending = invocation.run(context);
				pending.catch(() => undefined); // an error that arrives after the cancel is not reported anywhere
				const result = await Promise.race([pending, aborted]);
				if (result === 'aborted') {
					return cancelled();
				}
				if (context.signal.aborted && !result.ok) {
					return cancelled();
				}
				return { ...result, text: capResult(result.text) };
			} catch (error) {
				if (context.signal.aborted) {
					return cancelled();
				}
				const message = error instanceof Error ? error.message : String(error);
				return { ok: false, text: capResult(`${call.name} failed: ${message}`) };
			} finally {
				if (onAbort) {
					context.signal.removeEventListener('abort', onAbort);
				}
			}
		},
	};
}

function failed(summary: string, text: string): PreparedCall {
	return { summary, run: async () => ({ ok: false, text }) };
}

function cancelled(): ToolOutput {
	return { ok: false, text: 'Cancelled.', code: 'cancelled' };
}
