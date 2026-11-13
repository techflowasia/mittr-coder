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

/* ------------------------------------------------------------------------------------------------
 * Webview boundary. These messages cross postMessage between a UI and its host. They carry no
 * secrets: API keys never appear in any message type.
 * ---------------------------------------------------------------------------------------------- */

export type ProviderId = 'anthropic' | 'openai-compatible';

export const PROVIDER_IDS: readonly ProviderId[] = ['anthropic', 'openai-compatible'];

/** A piece of editor context offered as a chip. */
export interface ContextChip {
	kind: 'file' | 'selection';
	path: string;
	/** 1-based, inclusive. Only for selections. */
	startLine?: number;
	endLine?: number;
	truncated: boolean;
	/** Whether this chip will be sent with the next message. */
	enabled: boolean;
}

/** What was attached to a sent message, shown as chips under it. */
export interface SentAttachment {
	kind: 'file' | 'selection';
	path: string;
	startLine?: number;
	endLine?: number;
	truncated: boolean;
}

export type SetupIssue =
	| { kind: 'missing_key'; provider: ProviderId }
	| { kind: 'missing_model' }
	| { kind: 'missing_base_url'; setting: string };

export interface ProviderStatus {
	provider: ProviderId;
	keyPresent: boolean;
}

/** A transcript entry. User and assistant messages plus errors the host wants shown inline. */
export type TranscriptItem =
	| { kind: 'message'; message: ChatMessage; attachments?: SentAttachment[] }
	| { kind: 'error'; id: string; text: string };

export interface PanelState {
	transcript: TranscriptItem[];
	running: boolean;
	provider: ProviderId;
	model: string;
	recentModels: string[];
	providers: ProviderStatus[];
	setupIssue?: SetupIssue;
	chips: ContextChip[];
	/** Why no chip is offered for the active editor, when that is because of an exclusion. */
	contextNotice?: string;
}

/** UI → host. */
export type WebviewToHost =
	| { type: 'ready' }
	| { type: 'send'; text: string }
	| { type: 'stop' }
	| { type: 'new_chat' }
	| { type: 'set_model'; provider: ProviderId; model: string }
	| { type: 'set_attachments'; fileEnabled: boolean; selectionEnabled: boolean }
	| { type: 'fix_setup'; action: 'set_key' | 'open_settings'; provider?: ProviderId };

/** Host → UI. */
export type HostToWebview =
	| { type: 'snapshot'; state: PanelState }
	| { type: 'event'; event: AgentEvent }
	| { type: 'state'; state: PanelState };

function isObject(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function isProviderId(v: unknown): v is ProviderId {
	return typeof v === 'string' && (PROVIDER_IDS as readonly string[]).includes(v);
}

/** Validates an untrusted message from a UI. Returns the typed message or undefined. */
export function parseWebviewMessage(raw: unknown): WebviewToHost | undefined {
	if (!isObject(raw) || typeof raw.type !== 'string') {
		return undefined;
	}
	switch (raw.type) {
		case 'ready':
		case 'stop':
		case 'new_chat':
			return { type: raw.type };
		case 'send':
			return typeof raw.text === 'string' ? { type: 'send', text: raw.text } : undefined;
		case 'set_model':
			return isProviderId(raw.provider) && typeof raw.model === 'string'
				? { type: 'set_model', provider: raw.provider, model: raw.model }
				: undefined;
		case 'set_attachments':
			return typeof raw.fileEnabled === 'boolean' && typeof raw.selectionEnabled === 'boolean'
				? { type: 'set_attachments', fileEnabled: raw.fileEnabled, selectionEnabled: raw.selectionEnabled }
				: undefined;
		case 'fix_setup':
			if (raw.action !== 'set_key' && raw.action !== 'open_settings') {
				return undefined;
			}
			if (raw.provider !== undefined && !isProviderId(raw.provider)) {
				return undefined;
			}
			return { type: 'fix_setup', action: raw.action, provider: raw.provider };
		default:
			return undefined;
	}
}
