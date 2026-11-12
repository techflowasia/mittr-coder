/**
 * Shared contract between the agent core and every host/UI.
 * This package must not depend on any other workspace package.
 */

export type Role = 'user' | 'assistant';

export interface ChatMessage {
	id: string;
	role: Role;
	content: string;
}

export type ToolRisk = 'read' | 'write' | 'exec';

export interface ToolCall {
	id: string;
	name: string;
	input: unknown;
}

export interface ToolResult {
	callId: string;
	ok: boolean;
	output: string;
}

export interface ApprovalRequest {
	id: string;
	risk: ToolRisk;
	/** Human-readable summary, e.g. the exact command or a diff description. */
	summary: string;
	call: ToolCall;
}

export type ApprovalDecision = 'approve' | 'reject';

/** Everything the agent tells a UI. UIs render events; they never own agent state. */
export type AgentEvent =
	| { type: 'message_delta'; messageId: string; text: string }
	| { type: 'message_done'; message: ChatMessage }
	| { type: 'tool_call'; call: ToolCall }
	| { type: 'tool_result'; result: ToolResult }
	| { type: 'approval_request'; request: ApprovalRequest }
	| { type: 'error'; message: string }
	| { type: 'done'; reason: 'completed' | 'cancelled' | 'step_limit' | 'error' };

/** Commands a UI sends to the agent. */
export type ClientCommand =
	| { type: 'user_message'; sessionId: string; text: string }
	| { type: 'approval_response'; requestId: string; decision: ApprovalDecision }
	| { type: 'cancel'; sessionId: string };
