import type { HistoryMessage, ToolCall } from '@mittr/protocol';

/** What the model is told about a tool. `inputSchema` is a JSON Schema object describing the input. */
export interface ToolDefinition {
	name: string;
	description: string;
	inputSchema: Record<string, unknown>;
}

export interface ChatRequest {
	model: string;
	system?: string;
	messages: HistoryMessage[];
	/** Tools the model may call. Omitted (not empty) when there are none, so text-only requests are unchanged. */
	tools?: ToolDefinition[];
}

export type LLMChunk =
	| { type: 'text'; text: string }
	/** A complete call: adapters assemble streamed fragments first. `call.input` is undefined when it could not be read. */
	| { type: 'tool_call'; call: ToolCall }
	/** `truncated` is set only when the server ended the reply at its output limit (finish reason `length`). */
	| { type: 'done'; truncated?: true };

/** Provider-neutral LLM interface. Agent code never touches a vendor SDK. */
export interface LLMProvider {
	readonly id: string;
	/** Host (and a non-default port) requests are sent to, so a host application can tell the user where text goes. */
	readonly endpoint?: string;
	stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk>;
}
