import { isModeId, type ChatMessage, type ConversationSummary, type HistoryMessage, type ModeId, type SentAttachment, type ToolCall, type ToolCardState, type TranscriptItem } from '@mittr/protocol';

/** The version of the saved format. A file with another version is skipped and never changed. */
export const CONVERSATION_VERSION = 1;
/** Most conversations kept for one workspace; saving one more deletes the one updated longest ago. */
export const MAX_CONVERSATIONS = 50;
/** Most characters of one tool result kept in a saved conversation. */
export const RESULT_SAVE_LIMIT = 4_000;
/** About the most characters of history and transcript one saved conversation holds; older whole turns are dropped. */
export const CONVERSATION_SIZE_LIMIT = 1_000_000;
/** Largest file that is read back. */
export const MAX_FILE_BYTES = 3_000_000;
export const SECRET_NOTE = '[Not saved: this was the content of a secret-looking file.]';
const TITLE_LIMIT = 60;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const RESERVED_IDS = new Set(['index']);
const MAX_MESSAGES = 5_000;
const MAX_TEXT = 500_000;
const MAX_SHORT = 500;
const MAX_TOOL_INPUT = 100_000;

export function isValidConversationId(id: unknown): id is string {
	return typeof id === 'string' && ID_PATTERN.test(id) && !RESERVED_IDS.has(id);
}

export interface StoredConversation {
	version: typeof CONVERSATION_VERSION;
	id: string;
	title: string;
	createdAt: number;
	updatedAt: number;
	history: HistoryMessage[];
	transcript: TranscriptItem[];
	/** The mode the conversation was in. Absent in files saved before modes existed; those open in Code. */
	mode?: ModeId;
}

/** The title of a conversation: its first user message on one line, cut to 60 characters. */
export function titleOf(transcript: readonly TranscriptItem[]): string {
	for (const item of transcript) {
		if (item.kind === 'message' && item.message.role === 'user') {
			const line = item.message.content.replace(/\s+/g, ' ').trim();
			return line.length > TITLE_LIMIT ? line.slice(0, TITLE_LIMIT) : line;
		}
	}
	return 'Conversation';
}

const CUT_NOTE = /\n\[\d+ characters were cut when saved\.\]$/;

function savedResult(content: string): string {
	// A result that was cut when saved earlier (and came back through a restored conversation) is already within bounds.
	if (content === SECRET_NOTE || CUT_NOTE.test(content)) {
		return content;
	}
	return content.length > RESULT_SAVE_LIMIT ? `${content.slice(0, RESULT_SAVE_LIMIT)}\n[${content.length - RESULT_SAVE_LIMIT} characters were cut when saved.]` : content;
}

export interface SaveInput {
	id: string;
	/** Kept from the first save; made from the first message when absent. */
	title?: string;
	createdAt: number;
	updatedAt: number;
	history: readonly HistoryMessage[];
	transcript: readonly TranscriptItem[];
	/** Ids of the tool calls that read a secret-looking file; their results are not saved. */
	secretCalls: ReadonlySet<string>;
	mode?: ModeId;
}

/**
 * Makes the copy that goes to disk from the live conversation: the content of a secret-looking file is replaced
 * by a note, every other tool result is cut to 4,000 characters, cards that were running or waiting are saved as
 * cancelled, and the whole is trimmed to the size limit by dropping the oldest turns. The input is not changed.
 */
export function prepareForSave(input: SaveInput): StoredConversation {
	const history: HistoryMessage[] = input.history.map((message) => {
		if (message.role !== 'tool') {
			return { ...message, ...(message.role === 'assistant' && message.toolCalls ? { toolCalls: message.toolCalls.map((c) => ({ ...c })) } : {}) };
		}
		return { ...message, content: input.secretCalls.has(message.callId) ? SECRET_NOTE : savedResult(message.content) };
	});
	const transcript: TranscriptItem[] = input.transcript.map((item) => {
		if (item.kind === 'message') {
			return { ...item, message: { ...item.message } };
		}
		if (item.kind === 'tool' && (item.state === 'running' || item.state === 'waiting')) {
			return { ...item, state: 'cancelled' as const };
		}
		return { ...item };
	});
	return trimToLimit({
		version: CONVERSATION_VERSION,
		id: input.id,
		title: input.title ?? titleOf(input.transcript),
		createdAt: input.createdAt,
		updatedAt: input.updatedAt,
		history,
		transcript,
		...(input.mode ? { mode: input.mode } : {}),
	});
}

function sizeOf(conversation: StoredConversation): number {
	return JSON.stringify(conversation.history).length + JSON.stringify(conversation.transcript).length;
}

/**
 * Drops the oldest whole turns (a turn starts at a user message) from the history and the transcript together
 * until the conversation fits the size limit. The newest turn is always kept, so the history still starts at a
 * user message and no tool call loses its result.
 */
export function trimToLimit(conversation: StoredConversation): StoredConversation {
	let { history, transcript } = conversation;
	while (JSON.stringify(history).length + JSON.stringify(transcript).length > CONVERSATION_SIZE_LIMIT) {
		const nextTurn = history.findIndex((m, i) => i > 0 && m.role === 'user');
		const nextItem = transcript.findIndex((item, i) => i > 0 && item.kind === 'message' && item.message.role === 'user');
		if (nextTurn === -1 || nextItem === -1) {
			break;
		}
		history = history.slice(nextTurn);
		transcript = transcript.slice(nextItem);
	}
	return { ...conversation, history, transcript };
}

/** How many user and assistant messages a conversation holds, for the list. */
export function messageCount(history: readonly HistoryMessage[]): number {
	return history.filter((m) => m.role !== 'tool').length;
}

/* ------------------------------------------------------------------------------------------------
 * Reading is untrusted: a saved file can be damaged or written by something else.
 * ---------------------------------------------------------------------------------------------- */

export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const CARD_STATES: readonly ToolCardState[] = ['running', 'waiting', 'done', 'failed', 'refused', 'declined', 'cancelled'];

function parseToolCall(raw: unknown): ToolCall | undefined {
	if (!isObject(raw) || !text(raw.id, MAX_SHORT) || raw.id === '' || !text(raw.name, MAX_SHORT) || raw.name === '') {
		return undefined;
	}
	let size: number;
	try {
		size = JSON.stringify(raw.input ?? null).length;
	} catch {
		return undefined;
	}
	return size <= MAX_TOOL_INPUT ? { id: raw.id, name: raw.name, input: raw.input } : undefined;
}

function parseHistory(raw: unknown): Parsed<HistoryMessage[]> {
	if (!Array.isArray(raw) || raw.length > MAX_MESSAGES) {
		return { ok: false, reason: 'the history is not a list, or is too long' };
	}
	const out: HistoryMessage[] = [];
	const pending = new Set<string>();
	for (const item of raw) {
		if (!isObject(item) || !text(item.id, MAX_SHORT) || !text(item.content, MAX_TEXT)) {
			return { ok: false, reason: 'a history message is malformed' };
		}
		if (item.role === 'tool') {
			if (!text(item.callId, MAX_SHORT) || typeof item.ok !== 'boolean' || !pending.delete(item.callId)) {
				return { ok: false, reason: 'a tool result does not answer a tool call' };
			}
			out.push({ id: item.id, role: 'tool', callId: item.callId, ok: item.ok, content: item.content });
			continue;
		}
		if (item.role !== 'user' && item.role !== 'assistant') {
			return { ok: false, reason: 'a history message has an unknown role' };
		}
		if (pending.size > 0) {
			return { ok: false, reason: 'a tool call has no result' };
		}
		const message: ChatMessage = { id: item.id, role: item.role, content: item.content };
		if (item.toolCalls !== undefined) {
			if (item.role !== 'assistant' || !Array.isArray(item.toolCalls) || item.toolCalls.length > 100) {
				return { ok: false, reason: 'tool calls are malformed' };
			}
			const calls: ToolCall[] = [];
			for (const rawCall of item.toolCalls) {
				const call = parseToolCall(rawCall);
				if (!call || pending.has(call.id)) {
					return { ok: false, reason: 'a tool call is malformed' };
				}
				pending.add(call.id);
				calls.push(call);
			}
			if (calls.length > 0) {
				message.toolCalls = calls;
			}
		}
		out.push(message);
	}
	return pending.size === 0 ? { ok: true, value: out } : { ok: false, reason: 'a tool call has no result' };
}

function parseAttachments(raw: unknown): SentAttachment[] | undefined {
	if (!Array.isArray(raw) || raw.length > 20) {
		return undefined;
	}
	const out: SentAttachment[] = [];
	for (const a of raw) {
		if (!isObject(a) || (a.kind !== 'file' && a.kind !== 'selection' && a.kind !== 'skill' && a.kind !== 'problems') || !text(a.path, 1_000) || typeof a.truncated !== 'boolean') {
			return undefined;
		}
		out.push({
			kind: a.kind,
			path: a.path,
			truncated: a.truncated,
			...(typeof a.startLine === 'number' && Number.isFinite(a.startLine) ? { startLine: a.startLine } : {}),
			...(typeof a.endLine === 'number' && Number.isFinite(a.endLine) ? { endLine: a.endLine } : {}),
		});
	}
	return out;
}

function parseTranscript(raw: unknown): Parsed<TranscriptItem[]> {
	if (!Array.isArray(raw) || raw.length > MAX_MESSAGES * 3) {
		return { ok: false, reason: 'the transcript is not a list, or is too long' };
	}
	const out: TranscriptItem[] = [];
	/** Ids of the tool cards seen so far: a card belongs to a delegation only if that card came before it. */
	const toolIds = new Set<string>();
	for (const item of raw) {
		if (!isObject(item)) {
			return { ok: false, reason: 'a transcript item is malformed' };
		}
		switch (item.kind) {
			case 'message': {
				const m = item.message;
				if (!isObject(m) || !text(m.id, MAX_SHORT) || !text(m.content, MAX_TEXT) || (m.role !== 'user' && m.role !== 'assistant')) {
					return { ok: false, reason: 'a transcript message is malformed' };
				}
				const attachments = item.attachments === undefined ? undefined : parseAttachments(item.attachments);
				out.push({ kind: 'message', message: { id: m.id, role: m.role, content: m.content }, ...(attachments ? { attachments } : {}) });
				break;
			}
			case 'tool':
				if (!text(item.id, MAX_SHORT) || !text(item.name, MAX_SHORT) || !text(item.summary, MAX_TEXT) || !CARD_STATES.includes(item.state as ToolCardState)) {
					return { ok: false, reason: 'a tool card is malformed' };
				}
				toolIds.add(item.id);
				out.push({
					kind: 'tool',
					id: item.id,
					name: item.name,
					summary: item.summary,
					state: item.state as ToolCardState,
					...(typeof item.detail === 'string' && item.detail.length <= MAX_SHORT ? { detail: item.detail } : {}),
					...(item.auto === true ? { auto: true as const } : {}),
					// A card that names a delegation that is not in the file is shown as an ordinary card.
					...(typeof item.parentCallId === 'string' && item.parentCallId !== item.id && toolIds.has(item.parentCallId) ? { parentCallId: item.parentCallId } : {}),
				});
				break;
			case 'notice':
			case 'error':
				if (!text(item.id, MAX_SHORT) || !text(item.text, MAX_TEXT)) {
					return { ok: false, reason: 'a notice is malformed' };
				}
				out.push({ kind: item.kind, id: item.id, text: item.text });
				break;
			default:
				return { ok: false, reason: 'a transcript item has an unknown kind' };
		}
	}
	return { ok: true, value: out };
}

/** Checks a saved conversation. Nothing in `raw` is trusted; a bad file returns the reason it was refused. */
export function parseConversation(raw: unknown): Parsed<StoredConversation> {
	if (!isObject(raw)) {
		return { ok: false, reason: 'not a saved conversation' };
	}
	if (raw.version !== CONVERSATION_VERSION) {
		return { ok: false, reason: 'saved by a different version' };
	}
	if (!isValidConversationId(raw.id)) {
		return { ok: false, reason: 'the id is not valid' };
	}
	if (!text(raw.title, 200) || typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt) || typeof raw.updatedAt !== 'number' || !Number.isFinite(raw.updatedAt)) {
		return { ok: false, reason: 'the title or the times are not valid' };
	}
	const history = parseHistory(raw.history);
	if (!history.ok) {
		return history;
	}
	const transcript = parseTranscript(raw.transcript);
	if (!transcript.ok) {
		return transcript;
	}
	return { ok: true, value: { version: CONVERSATION_VERSION, id: raw.id, title: raw.title, createdAt: raw.createdAt, updatedAt: raw.updatedAt, history: history.value, transcript: transcript.value, ...(isModeId(raw.mode) ? { mode: raw.mode } : {}) } };
}

function parseSummary(raw: unknown): ConversationSummary | undefined {
	if (!isObject(raw) || !isValidConversationId(raw.id) || !text(raw.title, 200) || typeof raw.updatedAt !== 'number' || !Number.isFinite(raw.updatedAt) || typeof raw.messages !== 'number' || !Number.isInteger(raw.messages) || raw.messages < 0) {
		return undefined;
	}
	return { id: raw.id, title: raw.title, updatedAt: raw.updatedAt, messages: raw.messages };
}

/* ------------------------------------------------------------------------------------------------
 * The store: one file per conversation and an index, over a small files port.
 * ---------------------------------------------------------------------------------------------- */

/** The folder the conversations live in. Names are plain file names inside it. */
export interface FilesPort {
	/** The text of a file, or undefined when it is missing or larger than `maxBytes`. */
	read(name: string, maxBytes: number): Promise<string | undefined>;
	/** Replaces a file as a whole or not at all. */
	writeAtomic(name: string, text: string): Promise<void>;
	remove(name: string): Promise<void>;
	/** The names of the files in the folder. */
	list(): Promise<string[]>;
}

const INDEX = 'index.json';
const fileOf = (id: string): string => `${id}.json`;

export class ConversationStore {
	private queue: Promise<unknown> = Promise.resolve();
	/** The index on disk was saved by another version: it is read around and never rewritten. */
	private foreignIndex = false;

	constructor(private readonly files: FilesPort) {}

	/** Saves a conversation, then keeps the list within its limit. Saves run one after another. */
	save(conversation: StoredConversation): Promise<void> {
		return this.serial(async () => {
			if (!isValidConversationId(conversation.id)) {
				throw new Error('The conversation id is not valid.');
			}
			await this.files.writeAtomic(fileOf(conversation.id), JSON.stringify(conversation));
			const items = (await this.readIndex()).filter((s) => s.id !== conversation.id);
			items.push({ id: conversation.id, title: conversation.title, updatedAt: conversation.updatedAt, messages: messageCount(conversation.history) });
			items.sort((a, b) => b.updatedAt - a.updatedAt);
			for (const dropped of items.splice(MAX_CONVERSATIONS)) {
				await this.files.remove(fileOf(dropped.id));
			}
			await this.writeIndex(items);
		});
	}

	/** The saved conversations, most recently updated first. Rebuilds the index when it is missing or damaged. */
	list(): Promise<ConversationSummary[]> {
		return this.serial(async () => (await this.readIndex()).sort((a, b) => b.updatedAt - a.updatedAt));
	}

	/** A saved conversation, checked. A missing or bad file is reported, never thrown. */
	load(id: string): Promise<Parsed<StoredConversation>> {
		return this.serial(async () => {
			if (!isValidConversationId(id)) {
				return { ok: false as const, reason: 'the id is not valid' };
			}
			const raw = await this.files.read(fileOf(id), MAX_FILE_BYTES);
			if (raw === undefined) {
				return { ok: false as const, reason: 'the conversation is missing or too large' };
			}
			try {
				return parseConversation(JSON.parse(raw));
			} catch {
				return { ok: false as const, reason: 'the file is not valid' };
			}
		});
	}

	delete(id: string): Promise<void> {
		return this.serial(async () => {
			if (!isValidConversationId(id)) {
				return;
			}
			await this.files.remove(fileOf(id));
			await this.writeIndex((await this.readIndex()).filter((s) => s.id !== id));
		});
	}

	/** Removes every saved conversation of this workspace, including files the index did not know. */
	deleteAll(): Promise<void> {
		return this.serial(async () => {
			for (const name of await this.files.list()) {
				if (name === INDEX || (name.endsWith('.json') && isValidConversationId(name.slice(0, -5)))) {
					await this.files.remove(name);
				}
			}
		});
	}

	private serial<T>(work: () => Promise<T>): Promise<T> {
		const next = this.queue.then(work, work);
		this.queue = next.catch(() => undefined);
		return next;
	}

	private async readIndex(): Promise<ConversationSummary[]> {
		const names = await this.files.list();
		if (!names.includes(INDEX) && !names.some((name) => name.endsWith('.json') && isValidConversationId(name.slice(0, -5)))) {
			return [];
		}
		const raw = await this.files.read(INDEX, MAX_FILE_BYTES);
		if (raw !== undefined) {
			try {
				const parsed: unknown = JSON.parse(raw);
				this.foreignIndex = isObject(parsed) && typeof parsed.version === 'number' && parsed.version !== CONVERSATION_VERSION;
				if (isObject(parsed) && parsed.version === CONVERSATION_VERSION && Array.isArray(parsed.items)) {
					const known = new Set(await this.files.list());
					const items: ConversationSummary[] = [];
					for (const entry of parsed.items) {
						const summary = parseSummary(entry);
						if (summary && known.has(fileOf(summary.id)) && !items.some((s) => s.id === summary.id)) {
							items.push(summary);
						}
					}
					return items;
				}
			} catch {
				// damaged: rebuilt below
			}
		}
		return this.rebuild();
	}

	private async rebuild(): Promise<ConversationSummary[]> {
		const items: ConversationSummary[] = [];
		for (const name of await this.files.list()) {
			if (name === INDEX || !name.endsWith('.json') || !isValidConversationId(name.slice(0, -5))) {
				continue;
			}
			const raw = await this.files.read(name, MAX_FILE_BYTES);
			if (raw === undefined) {
				continue;
			}
			try {
				const parsed = parseConversation(JSON.parse(raw));
				if (parsed.ok && fileOf(parsed.value.id) === name) {
					items.push({ id: parsed.value.id, title: parsed.value.title, updatedAt: parsed.value.updatedAt, messages: messageCount(parsed.value.history) });
				}
			} catch {
				// not a conversation: left alone
			}
		}
		await this.writeIndex(items);
		return items;
	}

	private async writeIndex(items: ConversationSummary[]): Promise<void> {
		if (this.foreignIndex) {
			return;
		}
		return this.files.writeAtomic(INDEX, JSON.stringify({ version: CONVERSATION_VERSION, items }));
	}
}
