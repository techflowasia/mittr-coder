import type { ChatMessage, ToolCall } from '@mittr/protocol';

export interface ChatRequest {
	model: string;
	system?: string;
	messages: ChatMessage[];
}

export type LLMChunk =
	| { type: 'text'; text: string }
	| { type: 'tool_call'; call: ToolCall }
	| { type: 'done' };

/** Provider-neutral LLM interface. Agent code never touches a vendor SDK. */
export interface LLMProvider {
	readonly id: string;
	stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk>;
}
