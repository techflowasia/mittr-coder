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

export type ToolRisk = 'none' | 'read' | 'write' | 'exec';

export interface ToolCall {
	id: string;
	name: string;
	input: unknown;
}

/** Why a failed call failed in a way the UI shows differently. No code means an ordinary failure. */
export type ToolResultCode = 'refused' | 'declined' | 'cancelled';

export interface ToolResult {
	callId: string;
	ok: boolean;
	output: string;
	code?: ToolResultCode;
	/**
	 * A short reason that is safe to put on a card. When a tool sets it, a failed, refused, or declined card shows
	 * it instead of `output`: used where the output is data the card must not show, such as a command's output.
	 */
	reason?: string;
}

/** What a request for the user's approval is about. */
export type ApprovalKind = 'secret_read' | 'edit_file' | 'create_file' | 'run_command' | 'mcp_call' | 'skill_load';

/** What the assistant's request to load a skill is about, as the host knows it. Never words the assistant wrote. */
export interface SkillLoadView {
	/** The name the host listed. */
	name: string;
	/** The one-line description the host read from the skill file and cleaned. */
	description: string;
}

/** What a call to a tool of an MCP server will send, as the host knows it. The server's own description is never part of it. */
export interface McpCallView {
	/** The name the user gave the server in their settings. */
	server: string;
	/** The tool's real name on the server. */
	tool: string;
	/** The arguments as pretty-printed JSON, cut when long. */
	arguments: string;
	/** The arguments were cut to fit. */
	cut?: true;
}

/** Whether a change request edits an existing file or creates a new one. */
export type ChangeKind = 'edit' | 'create';

/** A command the assistant asks to run, exactly as it will run. Never shortened or reworded. */
export interface CommandView {
	text: string;
	timeoutSeconds: number;
	/** The folder it runs in. Added by the host, which is the one that knows. */
	folder?: string;
}

/** One line of a diff. `gap` marks lines left out between two parts of a change. */
export interface DiffLine {
	kind: 'context' | 'add' | 'remove' | 'gap';
	text: string;
	/** The line was longer than the display limit and `text` is only its beginning. */
	shortened?: boolean;
}

/** A change as the host works it out from the real file. Never built from text the assistant wrote. */
export interface DiffView {
	lines: DiffLine[];
	added: number;
	removed: number;
	/** Lines of the change that are not in `lines` because the diff was cut for length. */
	omitted: number;
}

export interface ApprovalRequest {
	id: string;
	/** The tool call that is waiting. */
	callId: string;
	kind: ApprovalKind;
	risk: ToolRisk;
	/** Short description of what would happen, written by the host or the tool, never by the assistant. */
	summary: string;
	/** The file the request is about, relative to the workspace. */
	path?: string;
	/** For a request to change a file: whether it is edited or created, and the exact change. */
	change?: ChangeKind;
	diff?: DiffView;
	/** For a request to run a command: what runs and its time limit. */
	command?: Omit<CommandView, 'folder'>;
	/** For a call to a tool of an MCP server: where it goes and what it will send. */
	mcp?: McpCallView;
	/** For a request to load a skill: which one, and its description from the skill file. */
	skill?: SkillLoadView;
	/** A sub-agent is asking, not the assistant itself. Set by the host, never by anything the assistant wrote. */
	subAgent?: true;
}

export type ApprovalDecision = 'approve' | 'reject';

/** What condensing a conversation did, so the user can be told. Sizes are estimates in tokens. */
export interface CondenseReport {
	/** Old tool results replaced by a short note. */
	trimmedResults: number;
	/** Earlier messages replaced by a summary. */
	summarizedMessages: number;
	tokensBefore: number;
	tokensAfter: number;
	/** The context window the estimate was compared with. */
	window: number;
	/** A summary was needed and could not be written. */
	summaryFailed?: boolean;
}

/** Everything the agent tells a UI. UIs render events; they never own agent state. */
export type AgentEvent =
	| { type: 'message_delta'; messageId: string; text: string }
	| { type: 'message_done'; message: ChatMessage }
	| {
			type: 'tool_call';
			call: ToolCall;
			/** Short human-readable description, for example "Read src/app.ts". */
			summary: string;
			/** The call belongs to the sub-agent started by the call with this id. */
			parentCallId?: string;
	  }
	| { type: 'tool_result'; result: ToolResult }
	| { type: 'approval_request'; request: ApprovalRequest }
	| { type: 'context_condensed'; report: CondenseReport }
	| { type: 'error'; message: string }
	/** `truncated` is set only on a completed reply that the model's output limit cut short. */
	| { type: 'done'; reason: 'completed' | 'cancelled' | 'step_limit' | 'error'; truncated?: true };

/** Commands a UI sends to the agent. */
export type ClientCommand =
	| { type: 'user_message'; sessionId: string; text: string }
	| { type: 'approval_response'; requestId: string; decision: ApprovalDecision }
	| { type: 'cancel'; sessionId: string };

/* ------------------------------------------------------------------------------------------------
 * Webview boundary. These messages cross postMessage between a UI and its host. They carry no
 * secrets: API keys never appear in any message type.
 * ---------------------------------------------------------------------------------------------- */

/** `mittr` is reached by signing in, not with an API key. */
export type ProviderId = 'anthropic' | 'openai-compatible' | 'mittr';

export const PROVIDER_IDS: readonly ProviderId[] = ['anthropic', 'openai-compatible', 'mittr'];

/** The providers that use an API key. `mittr` does not: its credential is a signed-in session. */
export type KeyProviderId = Exclude<ProviderId, 'mittr'>;

export const KEY_PROVIDER_IDS: readonly KeyProviderId[] = ['anthropic', 'openai-compatible'];

export function usesApiKey(provider: ProviderId): provider is KeyProviderId {
	return provider !== 'mittr';
}

/** What the assistant may do in a conversation. The host decides the tools from it; the webview only shows and sets it. */
export type ModeId = 'code' | 'architect' | 'debug';

export const MODE_IDS: readonly ModeId[] = ['code', 'architect', 'debug'];

export function isModeId(value: unknown): value is ModeId {
	return typeof value === 'string' && (MODE_IDS as readonly string[]).includes(value);
}

/**
 * A piece of editor context offered as a chip. `pinned_selection` and `problems` come from an editor quick action:
 * they hold what was captured when the action ran and replace the live `file` and `selection` chips while present.
 */
export interface ContextChip {
	kind: 'file' | 'selection' | 'pinned_selection' | 'problems';
	path: string;
	/** 1-based, inclusive. Only for selections and problems. */
	startLine?: number;
	endLine?: number;
	/** Only for `problems`: how many problems are attached. */
	count?: number;
	truncated: boolean;
	/** Whether this chip will be sent with the next message. */
	enabled: boolean;
}

/** What was attached to a sent message, shown as chips under it. */
export interface SentAttachment {
	kind: 'file' | 'selection' | 'skill' | 'problems';
	/** A workspace-relative path; for a `skill`, the skill's name. */
	path: string;
	startLine?: number;
	endLine?: number;
	truncated: boolean;
}

export type SetupIssue =
	| { kind: 'missing_key'; provider: KeyProviderId }
	| { kind: 'not_signed_in' }
	| { kind: 'missing_model' }
	| { kind: 'missing_base_url'; setting: string };

export interface ProviderStatus {
	provider: ProviderId;
	/** A credential is present: an API key, or for `mittr` a signed-in session. Never the credential itself. */
	keyPresent: boolean;
	/** Only for `mittr`: whether the person is signed in. */
	signedIn?: boolean;
	/** Only for `mittr`, when signed in: the name to show. */
	displayName?: string;
}

/** A model the signed-in Mittr account may use. The alias is opaque and goes back unchanged as the model name. */
export interface ModelOption {
	alias: string;
	label: string;
	description?: string;
}

export type ToolCardState = 'running' | 'waiting' | 'done' | 'failed' | 'refused' | 'declined' | 'cancelled';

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
			/** The call was approved by the user's auto-approve settings, with no request shown. */
			auto?: true;
			/** The call was made by the sub-agent started by the call with this id, so the card is shown under that one. */
			parentCallId?: string;
	  }
	| { kind: 'notice'; id: string; text: string }
	| { kind: 'error'; id: string; text: string };

/** Where a file's text would be sent if the user approves. */
export interface Destination {
	provider: ProviderId;
	/** Host name (plus a non-default port) of the address the provider is reached at, when known. */
	host?: string;
}

/** A request that is waiting for the user, shown as a card. Built by the host, never by the assistant. */
export type PendingRequest =
	| {
			kind: 'approval';
			id: string;
			callId: string;
			title: string;
			path?: string;
			destination?: Destination;
			change?: ChangeKind;
			diff?: DiffView;
			command?: CommandView;
			mcp?: McpCallView;
			skill?: SkillLoadView;
			/** A sub-agent is asking, not the assistant itself. */
			subAgent?: true;
	  }
	| { kind: 'question'; id: string; callId: string; question: string; options: string[]; shortened: boolean };

export interface PanelState {
	suggestions?: string[];
	transcript: TranscriptItem[];
	running: boolean;
	provider: ProviderId;
	model: string;
	recentModels: string[];
	providers: ProviderStatus[];
	/** Present only where Mittr sign-in exists (the editor): the models the account may use, empty until loaded. Never carries a token. */
	mittrModels?: ModelOption[];
	setupIssue?: SetupIssue;
	chips: ContextChip[];
	/** Why no chip is offered for the active editor, when that is because of an exclusion. */
	contextNotice?: string;
	/** The request the assistant is waiting on, if any. */
	pending?: PendingRequest;
	/** Present only while some kind of call is approved without asking (or would be, if not paused). */
	autoApprove?: AutoApproveState;
	/** Present only while the list of saved conversations is open. */
	history?: HistoryView;
	/** Present only while the Settings page is open. */
	settings?: SettingsView;
	/** Workspace files the user chose with @ for the next message. Chosen by the user, checked again by the host. */
	mentions: string[];
	/** The skill the user chose with / for the next message, if any. Chosen by the user, checked again by the host when the message is sent. */
	skill?: SkillChoice;
	/** What the assistant may do. Set by the user only, and only between turns. */
	mode: ModeId;
	/** The newest reply's changes that can be undone. Present only between replies, and only paths and actions: never file text. */
	checkpoint?: CheckpointView;
}

/** A skill chosen for the next message. Only the name: the host decides which file it is. */
export interface SkillChoice {
	name: string;
	/** Set once the message was sent and the skill's text had to be cut. */
	truncated?: boolean;
}

/** A skill the host offers: a folder in `.agents/skills/` with a valid `SKILL.md`. */
export interface SkillSummary {
	name: string;
	description: string;
}

/** A skill name is a folder name: lower-case words joined by single hyphens, never a path. */
export const SKILL_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SKILL_NAME_MAX = 64;

export function isSkillName(v: unknown): v is string {
	return typeof v === 'string' && v.length <= SKILL_NAME_MAX && SKILL_NAME_PATTERN.test(v);
}

/** What undo would do for one file the assistant changed. */
export interface CheckpointFile {
	path: string;
	/** `restore`: the file gets its earlier text. `delete`: the assistant created it, so undo removes it. */
	action: 'restore' | 'delete';
}

/** The changes of one reply, as the chat offers to undo them. */
export interface CheckpointView {
	/** Names this checkpoint; an undo for any other id is ignored. */
	id: string;
	files: CheckpointFile[];
	/** A command ran in the same reply. Undo does not reverse commands. */
	commandRan: boolean;
	/** A tool of an MCP server ran in the same reply. Undo does not reverse that either. */
	mcpRan?: true;
}

/** One saved conversation, as the list shows it. */
export interface ConversationSummary {
	id: string;
	title: string;
	/** Milliseconds since the epoch. */
	updatedAt: number;
	/** How many user and assistant messages it holds. */
	messages: number;
}

/** The list of saved conversations. Present exactly while the list is open. */
export interface HistoryView {
	entries: ConversationSummary[];
	/** Saving is on. When it is off the list is empty and says so. */
	enabled: boolean;
	/** Why the last open or delete did not work. */
	error?: string;
}

/** The kinds of call the user's settings approve without asking. */
export type AutoApproveKind = 'edit_file' | 'create_file' | 'commands';

export interface AutoApproveState {
	kinds: AutoApproveKind[];
	/** The user pressed "Ask me every time" in this tab: every call asks until they resume. */
	paused: boolean;
}

/**
 * The only settings the Settings page can change, relative to the `mittrCoder.` section. `mcp.servers` is not here on
 * purpose: a server is a program the machine will run, so it is shown on the page and edited only in the editor.
 */
export const SETTING_KEYS = [
	'suggestions.enabled',
	'mittr.environment',
	'anthropic.baseUrl',
	'openaiCompatible.baseUrl',
	'history.enabled',
	'maxSteps',
	'contextWindow',
	'autoApprove.editFile',
	'autoApprove.createFile',
	'autoApprove.commands',
] as const;

export type SettingKey = (typeof SETTING_KEYS)[number];

/** The value each setting holds. */
export interface SettingsValues {
	'suggestions.enabled': boolean;
	'mittr.environment': string;
	'anthropic.baseUrl': string;
	'openaiCompatible.baseUrl': string;
	'history.enabled': boolean;
	maxSteps: number;
	contextWindow: number;
	'autoApprove.editFile': boolean;
	'autoApprove.createFile': boolean;
	'autoApprove.commands': string[];
}

export type SettingValue = SettingsValues[SettingKey];

export function isSettingKey(v: unknown): v is SettingKey {
	return typeof v === 'string' && (SETTING_KEYS as readonly string[]).includes(v);
}

/** The most entries and the longest entry the parser lets through for a list; the host applies the real limits and says why. */
const SETTING_LIST_PARSE_MAX = 200;
const SETTING_TEXT_PARSE_MAX = 2_000;

/** Which settings are text, switches, whole numbers or lists. The host decides what values of each kind are acceptable. */
const SETTING_KIND: Record<SettingKey, 'text' | 'switch' | 'number' | 'list'> = {
	'suggestions.enabled': 'switch',
	'mittr.environment': 'text',
	'anthropic.baseUrl': 'text',
	'openaiCompatible.baseUrl': 'text',
	'history.enabled': 'switch',
	maxSteps: 'number',
	contextWindow: 'number',
	'autoApprove.editFile': 'switch',
	'autoApprove.createFile': 'switch',
	'autoApprove.commands': 'list',
};

/** A value of the right kind for the key, or undefined. Only the shape is checked here; the host checks the range and meaning. */
function parseSettingValue(key: SettingKey, value: unknown): SettingValue | undefined {
	switch (SETTING_KIND[key]) {
		case 'text':
			return typeof value === 'string' && value.length <= SETTING_TEXT_PARSE_MAX ? value : undefined;
		case 'switch':
			return typeof value === 'boolean' ? value : undefined;
		case 'number':
			return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
		case 'list':
			return Array.isArray(value) && value.length <= SETTING_LIST_PARSE_MAX && value.every((e) => typeof e === 'string' && e.length <= SETTING_TEXT_PARSE_MAX) ? [...(value as string[])] : undefined;
	}
}

/** What the Settings page shows. Present exactly while the page is open. Never carries a key, a token or a value from the conversation. */
export interface SettingsView {
	/** The value in use for each setting: the user's own for the ones a workspace cannot set, the effective one for the rest. */
	values: SettingsValues;
	/** Settings a workspace or a folder also sets, so a change saved for the user does not apply in this window. */
	overridden: SettingKey[];
	/** The MCP servers the user listed, by name. They are shown, never edited, on the page. */
	mcp: { names: string[]; invalid: number };
	/** The workspace is trusted. When it is not, nothing is approved in advance whatever the switches say. */
	trusted: boolean;
	/** Why the last change was refused, with the setting it was for. */
	refused?: { key: SettingKey; reason: string };
	/** The setting the last change saved. `seq` grows, so the page can tell a new save from an old one. */
	saved?: { key: SettingKey; seq: number };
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
	if (result.code === 'declined') {
		return 'declined';
	}
	return result.code === 'cancelled' ? 'cancelled' : 'failed';
}

/**
 * Applies a tool event to a transcript and returns the new transcript (the input is not changed). A call adds
 * a running card; its result sets the card's state and, for a failure, refusal or decline only, the reason. What a tool
 * returned successfully is never kept. Other events leave the transcript as it is. The host and the UI both use
 * this, so a card means the same thing on either side.
 */
export function applyToolEvent(transcript: readonly TranscriptItem[], event: AgentEvent): TranscriptItem[] {
	if (event.type === 'tool_call') {
		if (transcript.some((i) => i.kind === 'tool' && i.id === event.call.id)) {
			return [...transcript];
		}
		return [...transcript, { kind: 'tool', id: event.call.id, name: event.call.name, summary: event.summary, state: 'running', ...(event.parentCallId ? { parentCallId: event.parentCallId } : {}) }];
	}
	if (event.type === 'tool_result') {
		const state = toolStateOf(event.result);
		const reason = state === 'failed' || state === 'refused' || state === 'declined' ? (event.result.reason ?? event.result.output).slice(0, TOOL_DETAIL_LIMIT) : undefined;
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
	| { type: 'suggestions_clear' }
	| { type: 'ready' }
	| { type: 'mittr_session_changed' }
	| { type: 'send'; text: string }
	| { type: 'stop' }
	| { type: 'new_chat' }
	| { type: 'set_model'; provider: ProviderId; model: string }
	| { type: 'set_mode'; mode: ModeId }
	| { type: 'set_attachments'; fileEnabled: boolean; selectionEnabled: boolean }
	| { type: 'fix_setup'; action: 'set_key' | 'open_settings'; provider?: KeyProviderId }
	/** Starts signing in to Mittr in the system browser. Carries nothing: the host holds every secret. */
	| { type: 'sign_in' }
	| { type: 'sign_out' }
	| { type: 'approval_response'; id: string; decision: ApprovalDecision }
	/** No `answer` means the user declined to answer. */
	| { type: 'question_response'; id: string; answer?: string }
	/** `paused: true` makes every call ask; `false` returns to what the user's settings say. It can never switch anything on. */
	| { type: 'auto_approve'; paused: boolean }
	| { type: 'history_show' }
	| { type: 'history_hide' }
	| { type: 'history_open'; id: string }
	| { type: 'history_delete'; id: string }
	| { type: 'history_delete_all' }
	| { type: 'settings_show' }
	| { type: 'settings_hide' }
	/**
	 * Asks the host to change one setting. It carries only the key and the value: whether the user has agreed is the host's
	 * to find out, so nothing the page says about that is read.
	 */
	| { type: 'set_setting'; key: SettingKey; value: SettingValue }
	/** Opens a setting in the editor's own settings: the MCP servers, or all of this extension's settings. */
	| { type: 'settings_open'; target: 'mcp' | 'all' }
	/** Asks for workspace files matching what was typed after @. `id` grows, so an old answer can be told from the latest. */
	| { type: 'mention_search'; id: number; query: string }
	| { type: 'mention_add'; path: string }
	| { type: 'mention_remove'; path: string }
	/** Asks for skills matching what was typed after a leading /. `id` grows, like `mention_search`. */
	| { type: 'skill_search'; id: number; query: string }
	| { type: 'skill_add'; name: string }
	| { type: 'skill_remove' }
	| { type: 'undo_changes'; id: string }
	/** The answer to `fill_draft` with the same id: whether the page put the text in an empty, enabled message box. */
	| { type: 'draft_fill_result'; id: number; applied: boolean }
	/** Removes a pinned quick-action chip. Removing the selection also removes its problems. */
	| { type: 'pinned_remove'; kind: 'selection' | 'problems' };

/** Host → UI. */
export type HostToWebview =
	/** Editor reveal only: restore safe approval focus, without changing conversation state or running actions. */
	| { type: 'focus_chat' }
	/**
	 * Editor quick actions only: put `text` in the message box if it is empty and enabled, without sending, and answer
	 * with `draft_fill_result`. Ids increase; a page ignores an id that is not newer than the last one it handled.
	 */
	| { type: 'fill_draft'; id: number; text: string }
	| { type: 'snapshot'; state: PanelState }
	| { type: 'event'; event: AgentEvent }
	| { type: 'state'; state: PanelState }
	/** The answer to `mention_search` with the same id: workspace-relative paths, best first. */
	| { type: 'mention_results'; id: number; paths: string[]; incomplete: boolean }
	/** The answer to `skill_search` with the same id. `reason` is set when skills are off (for example, an untrusted workspace) and `skills` is then empty. */
	| { type: 'skill_results'; id: number; skills: SkillSummary[]; reason?: string };

function isObject(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function isProviderId(v: unknown): v is ProviderId {
	return typeof v === 'string' && (PROVIDER_IDS as readonly string[]).includes(v);
}

export function isKeyProviderId(v: unknown): v is KeyProviderId {
	return typeof v === 'string' && (KEY_PROVIDER_IDS as readonly string[]).includes(v);
}

/** Validates an untrusted message from a UI. Returns the typed message or undefined. */
export function parseWebviewMessage(raw: unknown): WebviewToHost | undefined {
	if (!isObject(raw) || typeof raw.type !== 'string') {
		return undefined;
	}
	switch (raw.type) {
		case 'suggestions_clear':
			return { type: 'suggestions_clear' };
		case 'ready':
		case 'mittr_session_changed':
		case 'stop':
		case 'new_chat':
		case 'sign_in':
		case 'sign_out':
			return { type: raw.type };
		case 'send':
			return typeof raw.text === 'string' ? { type: 'send', text: raw.text } : undefined;
		case 'set_model':
			return isProviderId(raw.provider) && typeof raw.model === 'string'
				? { type: 'set_model', provider: raw.provider, model: raw.model }
				: undefined;
		case 'set_mode':
			return isModeId(raw.mode) ? { type: 'set_mode', mode: raw.mode } : undefined;
		case 'set_attachments':
			return typeof raw.fileEnabled === 'boolean' && typeof raw.selectionEnabled === 'boolean'
				? { type: 'set_attachments', fileEnabled: raw.fileEnabled, selectionEnabled: raw.selectionEnabled }
				: undefined;
		case 'fix_setup':
			if (raw.action !== 'set_key' && raw.action !== 'open_settings') {
				return undefined;
			}
			if (raw.provider !== undefined && !isKeyProviderId(raw.provider)) {
				return undefined;
			}
			return { type: 'fix_setup', action: raw.action, provider: raw.provider };
		case 'approval_response':
			return typeof raw.id === 'string' && raw.id !== '' && (raw.decision === 'approve' || raw.decision === 'reject')
				? { type: 'approval_response', id: raw.id, decision: raw.decision }
				: undefined;
		case 'question_response':
			if (typeof raw.id !== 'string' || raw.id === '') {
				return undefined;
			}
			if (raw.answer === undefined) {
				return { type: 'question_response', id: raw.id };
			}
			return typeof raw.answer === 'string' ? { type: 'question_response', id: raw.id, answer: raw.answer } : undefined;
		case 'history_show':
		case 'history_hide':
		case 'history_delete_all':
		case 'settings_show':
		case 'settings_hide':
			return { type: raw.type };
		case 'set_setting': {
			if (!isSettingKey(raw.key)) {
				return undefined;
			}
			const value = parseSettingValue(raw.key, raw.value);
			return value === undefined ? undefined : ({ type: 'set_setting', key: raw.key, value } as WebviewToHost);
		}
		case 'settings_open':
			return raw.target === 'mcp' || raw.target === 'all' ? { type: 'settings_open', target: raw.target } : undefined;
		case 'mention_search':
			return typeof raw.id === 'number' && Number.isInteger(raw.id) && raw.id >= 0 && typeof raw.query === 'string' ? { type: 'mention_search', id: raw.id, query: raw.query } : undefined;
		case 'mention_add':
		case 'mention_remove':
			return typeof raw.path === 'string' && raw.path !== '' ? { type: raw.type, path: raw.path } : undefined;
		case 'skill_search':
			return typeof raw.id === 'number' && Number.isInteger(raw.id) && raw.id >= 0 && typeof raw.query === 'string' ? { type: 'skill_search', id: raw.id, query: raw.query } : undefined;
		case 'skill_add':
			return isSkillName(raw.name) ? { type: 'skill_add', name: raw.name } : undefined;
		case 'skill_remove':
			return { type: 'skill_remove' };
		case 'undo_changes':
		case 'history_open':
		case 'history_delete':
			return typeof raw.id === 'string' && raw.id !== '' ? { type: raw.type, id: raw.id } : undefined;
		case 'auto_approve':
			return typeof raw.paused === 'boolean' ? { type: 'auto_approve', paused: raw.paused } : undefined;
		case 'draft_fill_result':
			return typeof raw.id === 'number' && Number.isInteger(raw.id) && raw.id >= 0 && typeof raw.applied === 'boolean'
				? { type: 'draft_fill_result', id: raw.id, applied: raw.applied }
				: undefined;
		case 'pinned_remove':
			return raw.kind === 'selection' || raw.kind === 'problems' ? { type: 'pinned_remove', kind: raw.kind } : undefined;
		default:
			return undefined;
	}
}
