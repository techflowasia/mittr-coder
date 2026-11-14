/**
 * Shared contract between the agent core and every host/UI.
 * This package must not depend on any other workspace package.
 */

export type Role = 'user' | 'assistant';

export interface ChatMessage {
	id: string;
	role: Role;
	content: string;
	/** Tools an assistant message asked for. Only on assistant messages; each needs a result in the history. */
	toolCalls?: ToolCall[];
}

/** What a tool call produced, as it sits in the conversation. Not a UI message: transcripts only hold ChatMessage. */
export interface ToolResultMessage {
	id: string;
	role: 'tool';
	callId: string;
	ok: boolean;
	content: string;
}

/** Everything a conversation can contain. Providers receive this; the UI transcript never holds a ToolResultMessage. */
export type HistoryMessage = ChatMessage | ToolResultMessage;

export function isToolResultMessage(message: HistoryMessage): message is ToolResultMessage {
	return message.role === 'tool';
}

export type ToolRisk = 'read' | 'write' | 'exec';

export interface ToolCall {
	id: string;
	name: string;
	input: unknown;
}

/** Why a failed call failed in a way the UI shows differently. No code means an ordinary failure. */
export type ToolResultCode = 'refused' | 'cancelled';

export interface ToolResult {
	callId: string;
	ok: boolean;
	output: string;
	code?: ToolResultCode;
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
	| { type: 'tool_call'; call: ToolCall; /** Short human-readable description, for example "Read src/app.ts". */ summary: string }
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

export type ToolCardState = 'running' | 'done' | 'failed' | 'refused' | 'cancelled';

/** A transcript entry. Messages, tool cards, neutral notices, and errors the host wants shown inline. */
export type TranscriptItem =
	| { kind: 'message'; message: ChatMessage; attachments?: SentAttachment[] }
	| {
			kind: 'tool';
			/** The tool call id. */
			id: string;
			name: string;
			summary: string;
			state: ToolCardState;
			/** Only the reason for a failed or refused call. Never what the tool returned. */
			detail?: string;
	  }
	| { kind: 'notice'; id: string; text: string }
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

/** Longest failure or refusal reason kept on a tool card. */
const TOOL_DETAIL_LIMIT = 200;

/** The card state for a finished call: done, refused, cancelled, or an ordinary failure. */
export function toolStateOf(result: ToolResult): ToolCardState {
	if (result.ok) {
		return 'done';
	}
	if (result.code === 'refused') {
		return 'refused';
	}
	return result.code === 'cancelled' ? 'cancelled' : 'failed';
}

/**
 * Applies a tool event to a transcript and returns the new transcript (the input is not changed). A call adds
 * a running card; its result sets the card's state and, for a failure or refusal only, the reason. What a tool
 * returned successfully is never kept. Other events leave the transcript as it is. The host and the UI both use
 * this, so a card means the same thing on either side.
 */
export function applyToolEvent(transcript: readonly TranscriptItem[], event: AgentEvent): TranscriptItem[] {
	if (event.type === 'tool_call') {
		if (transcript.some((i) => i.kind === 'tool' && i.id === event.call.id)) {
			return [...transcript];
		}
		return [...transcript, { kind: 'tool', id: event.call.id, name: event.call.name, summary: event.summary, state: 'running' }];
	}
	if (event.type === 'tool_result') {
		const state = toolStateOf(event.result);
		const reason = state === 'failed' || state === 'refused' ? event.result.output.slice(0, TOOL_DETAIL_LIMIT) : undefined;
		return transcript.map((item) => {
			if (item.kind !== 'tool' || item.id !== event.result.callId) {
				return item;
			}
			const { detail: _previous, ...rest } = item;
			return { ...rest, state, ...(reason ? { detail: reason } : {}) };
		});
	}
	return [...transcript];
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
