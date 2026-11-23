import type { PanelPort } from '@mittr/host';
import {
	applyToolEvent,
	type AgentEvent,
	type CheckpointView,
	type Destination,
	type HostToWebview,
	type PanelState,
	type PendingRequest,
	type SetupIssue,
	type SkillSummary,
	type ToolCardState,
	type TranscriptItem,
} from '@mittr/protocol';
import { StreamSanitizer, stripControl, visible } from './sanitize';

/** Somewhere to write text. */
export interface Sink {
	write(text: string): void;
}

export interface RendererOptions {
	/** Standard output. */
	out: Sink;
	/** Standard error. */
	err: Sink;
	/** One shot: only the assistant's text goes to `out`, everything else to `err`. */
	split: boolean;
	/** Colors are used only when this is true (a terminal, no NO_COLOR, no --no-color). */
	color: boolean;
	/** Called once for each new request the assistant is waiting on. */
	onPending?: (pending: PendingRequest) => void;
	/** The words for a missing setting, from the session (which knows the file and the variables). */
	describeSetup?: (issue: SetupIssue) => string;
}

const PROVIDER_LABEL: Record<Destination['provider'], string> = { anthropic: 'Anthropic', 'openai-compatible': 'an OpenAI-compatible server', mittr: 'Mittr' };

export function destinationText(destination: Destination | undefined): string | undefined {
	if (!destination) {
		return undefined;
	}
	const provider = PROVIDER_LABEL[destination.provider];
	return destination.host ? `${provider} (${visible(destination.host)})` : provider;
}

const STATE_WORD: Record<ToolCardState, string> = {
	running: 'running',
	waiting: 'waiting for you',
	done: 'done',
	failed: 'failed',
	refused: 'refused',
	declined: 'declined',
	cancelled: 'cancelled',
};

const DIFF_LINES_SHOWN = 200;

/** What a request is about, as plain lines. Everything the model could influence is shown with `visible`. */
export function describePending(pending: PendingRequest): string[] {
	if (pending.kind === 'question') {
		const lines = [visible(pending.question)];
		pending.options.forEach((option, i) => lines.push(`  ${i + 1}. ${visible(option)}`));
		if (pending.shortened) {
			lines.push('(the question was cut to fit)');
		}
		return lines;
	}
	const lines: string[] = [];
	if (pending.subAgent) {
		lines.push('A sub-agent is asking, not the assistant itself.');
	}
	lines.push(pending.skill ? 'The assistant asks to load a skill' : pending.mcp ? 'The assistant asks to call a tool of an MCP server' : pending.command ? 'The assistant asks to run a command' : pending.change ? 'The assistant asks to change a file' : 'The assistant asks your permission');
	lines.push(visible(pending.title));
	if (pending.path) {
		lines.push(`File: ${visible(pending.path)}`);
	}
	if (pending.skill) {
		lines.push(`Skill: ${visible(pending.skill.name)}`);
		if (pending.skill.description) {
			lines.push(`From the skill file: ${visible(pending.skill.description)}`);
		}
	}
	if (pending.mcp) {
		lines.push(`Server: ${visible(pending.mcp.server)}`, `Tool: ${visible(pending.mcp.tool)}`, 'Arguments:');
		lines.push(...visible(pending.mcp.arguments).split('\n').map((l) => `    ${l}`));
		if (pending.mcp.cut) {
			lines.push('The arguments are cut here; the server gets all of them.');
		}
	}
	if (pending.command) {
		if (pending.command.folder) {
			lines.push(`Folder: ${visible(pending.command.folder)}`);
		}
		lines.push('Command:');
		lines.push(...visible(pending.command.text).split('\n').map((l) => `    ${l}`));
		lines.push(`Time limit: ${pending.command.timeoutSeconds} seconds.`);
	}
	if (pending.change === 'create') {
		lines.push('This is a new file.');
	}
	if (pending.diff) {
		lines.push(`${pending.diff.added} added, ${pending.diff.removed} removed`);
		const marks = { context: ' ', add: '+', remove: '-', gap: '.' } as const;
		for (const line of pending.diff.lines.slice(0, DIFF_LINES_SHOWN)) {
			lines.push(`  ${marks[line.kind]} ${line.kind === 'gap' ? '... (lines not shown)' : visible(line.text)}${line.shortened ? ' [line cut]' : ''}`);
		}
		const hidden = pending.diff.lines.length - DIFF_LINES_SHOWN;
		if (hidden > 0 || pending.diff.omitted > 0) {
			lines.push(`  ... ${Math.max(0, hidden) + pending.diff.omitted} more lines of the change are not shown`);
		}
	}
	const destination = destinationText(pending.destination);
	if (pending.skill) {
		lines.push(`If you approve, the text of this skill is sent to ${destination ?? 'the model'}. It was written in this workspace and gives no permission.`);
	} else if (pending.mcp) {
		lines.push(`The server gets these arguments and can act with its own permissions. What it returns is sent to ${destination ?? 'the model'}.`);
	} else if (pending.command) {
		lines.push(`Runs on your computer with your permissions. Its output is sent to ${destination ?? 'the model'}.`);
	} else if (pending.change) {
		lines.push('If you approve, this change is written to the file.');
	} else {
		lines.push(`If you approve, the text of the file is sent to ${destination ?? 'the model'}.`);
	}
	return lines;
}

/**
 * Prints what the controller sends to a panel, as text. Each thing is printed once: the assistant's words as
 * they stream in, each tool call when it starts and when it ends, and every notice, error, and request when it
 * first appears in a state. Everything the model, a file, or a server can influence goes through the sanitizer.
 */
export class Renderer implements PanelPort {
	private readonly streams = new Map<string, { sanitizer: StreamSanitizer; shown: number }>();
	private readonly finished = new Set<string>();
	private readonly seen = new Set<string>();
	private readonly toolEnds = new Set<string>();
	private cards: TranscriptItem[] = [];
	/** Text the user typed, which the transcript will echo back and must not be printed again. */
	private readonly echoes: string[] = [];
	private openLine: Sink | undefined;
	private lastPending: string | undefined;
	private lastCheckpoint: string | undefined;
	private shownIssue: string | undefined;
	private shownAutoApprove: string | undefined;
	private shownHistory: string | undefined;
	private shownContext: string | undefined;
	private shownMentions: string | undefined;
	private shownSkill: string | undefined;
	private latest: PanelState | undefined;
	/** The id of the first item of the conversation being shown: when it changes, the conversation was replaced. */
	private conversationKey = '';
	/** How the last reply ended, for the exit code of a one-shot run. */
	lastDone: 'completed' | 'cancelled' | 'error' | 'step_limit' | undefined;

	constructor(private readonly options: RendererOptions) {}

	/** The newest state the controller sent. */
	/** The host's latest answer to a file search (what `/add` lists). */
	mentionResults: { id: number; paths: string[]; incomplete: boolean } | undefined;
	/** The host's latest answer to a skill search (what `/skill` lists). Not yet cleaned: the reader prints it with `stripControl`. */
	skillResults: { id: number; skills: SkillSummary[]; reason?: string } | undefined;

	get state(): PanelState | undefined {
		return this.latest;
	}

	post(message: HostToWebview): void {
		switch (message.type) {
			case 'event':
				this.onEvent(message.event);
				break;
			case 'snapshot':
			case 'state':
				this.onState(message.state);
				break;
			case 'mention_results':
				this.mentionResults = { id: message.id, paths: message.paths, incomplete: message.incomplete };
				break;
			case 'skill_results':
				this.skillResults = { id: message.id, skills: message.skills, ...(message.reason !== undefined ? { reason: message.reason } : {}) };
				break;
			default:
				break;
		}
	}

	/** The user typed this line: its echo in the transcript is not printed again. */
	expectEcho(text: string): void {
		this.echoes.push(text.trim());
	}

	/** Ends a line that is still open, so the next thing starts on its own line. */
	endLine(): void {
		if (this.openLine) {
			this.openLine.write('\n');
			this.openLine = undefined;
		}
	}

	/** Prints one line of information, in the dim style. */
	info(line: string): void {
		this.endLine();
		this.infoSink.write(`${this.paint('2', stripControl(line))}\n`);
	}

	/** Prints lines that were already made safe by the caller (a prompt, a request). */
	raw(lines: readonly string[], sink: Sink = this.infoSink): void {
		this.endLine();
		sink.write(`${lines.join('\n')}\n`);
	}

	paint(code: string, text: string): string {
		return this.options.color ? `\u001B[${code}m${text}\u001B[0m` : text;
	}

	private get infoSink(): Sink {
		return this.options.split ? this.options.err : this.options.out;
	}

	private write(sink: Sink, text: string): void {
		if (text === '') {
			return;
		}
		if (this.openLine && this.openLine !== sink) {
			this.endLine();
		}
		sink.write(text);
		this.openLine = text.endsWith('\n') ? undefined : sink;
	}

	private line(sink: Sink, text: string): void {
		this.endLine();
		sink.write(`${text}\n`);
	}

	private onEvent(event: AgentEvent): void {
		switch (event.type) {
			case 'message_delta': {
				const stream = this.streams.get(event.messageId) ?? { sanitizer: new StreamSanitizer(), shown: 0 };
				if (!this.streams.has(event.messageId)) {
					this.streams.set(event.messageId, stream);
					this.endLine();
					this.options.out.write('\n');
				}
				stream.shown += event.text.length;
				this.write(this.options.out, stream.sanitizer.push(event.text));
				break;
			}
			case 'message_done': {
				const id = event.message.id;
				const stream = this.streams.get(id) ?? { sanitizer: new StreamSanitizer(), shown: 0 };
				if (!this.streams.has(id) && event.message.content.trim() !== '') {
					this.endLine();
					this.options.out.write('\n');
				}
				this.write(this.options.out, stream.sanitizer.push(event.message.content.slice(stream.shown)) + stream.sanitizer.flush());
				stream.shown = event.message.content.length;
				this.streams.set(id, stream);
				this.finished.add(id);
				this.seen.add(id);
				this.endLine();
				break;
			}
			case 'tool_call': {
				this.cards = applyToolEvent(this.cards, event);
				this.seen.add(event.call.id);
				const indent = event.parentCallId ? '    ' : '  ';
				this.line(this.infoSink, this.paint('2', `${indent}... ${stripControl(event.summary)}`));
				break;
			}
			case 'tool_result': {
				this.cards = applyToolEvent(this.cards, event);
				const card = this.cards.find((c) => c.kind === 'tool' && c.id === event.result.callId);
				if (card && card.kind === 'tool' && !this.toolEnds.has(card.id)) {
					this.toolEnds.add(card.id);
					this.printToolEnd(card);
				}
				break;
			}
			case 'done':
				this.lastDone = event.reason;
				break;
			default:
				break;
		}
	}

	private printToolEnd(card: Extract<TranscriptItem, { kind: 'tool' }>): void {
		const indent = card.parentCallId ? '    ' : '  ';
		const ok = card.state === 'done';
		const mark = ok ? this.paint('32', 'ok') : this.paint('31', 'x');
		const detail = card.detail && !ok ? `: ${stripControl(card.detail).replace(/\s+/g, ' ')}` : '';
		// The state that marks a call as approved by the user's settings usually arrives before the call ends.
		const marked = card.auto === true || this.latest?.transcript.some((i) => i.kind === 'tool' && i.id === card.id && i.auto === true);
		const auto = marked ? ' (approved automatically)' : '';
		this.line(this.infoSink, `${indent}${mark} ${stripControl(card.summary)} - ${STATE_WORD[card.state]}${detail}${auto}`);
	}

	private onState(state: PanelState): void {
		this.latest = state;
		const first = state.transcript[0];
		const key = first ? (first.kind === 'message' ? first.message.id : first.id) : '';
		if (key !== this.conversationKey) {
			// A new chat or an opened conversation: what was shown belongs to another conversation. What the user typed is kept.
			this.conversationKey = key;
			this.streams.clear();
			this.finished.clear();
			this.seen.clear();
			this.toolEnds.clear();
			this.cards = [];
		}
		for (const item of state.transcript) {
			this.onItem(item);
		}
		if (state.setupIssue) {
			const key = JSON.stringify(state.setupIssue);
			if (key !== this.shownIssue) {
				this.shownIssue = key;
				this.line(this.options.err, this.paint('33', this.options.describeSetup?.(state.setupIssue) ?? 'Something is missing in the setup.'));
			}
		} else {
			this.shownIssue = undefined;
		}
		if (state.autoApprove) {
			const key = JSON.stringify(state.autoApprove);
			if (key !== this.shownAutoApprove) {
				this.shownAutoApprove = key;
				this.info(state.autoApprove.paused ? 'Auto-approve is paused: every call asks.' : `Auto-approve is on for: ${state.autoApprove.kinds.join(', ')} (your own settings).`);
			}
		}
		if (state.history) {
			const key = JSON.stringify(state.history);
			if (key !== this.shownHistory) {
				this.shownHistory = key;
				this.printHistory(state.history);
			}
		} else {
			this.shownHistory = undefined;
		}
		if (state.contextNotice !== this.shownContext) {
			this.shownContext = state.contextNotice;
			if (state.contextNotice) {
				this.info(state.contextNotice);
			}
		}
		const mentions = state.mentions.join('\u0000');
		if (mentions !== this.shownMentions) {
			this.shownMentions = mentions;
			if (state.mentions.length > 0) {
				this.info(`Attached to your next message: ${state.mentions.map((m) => visible(m)).join(', ')}`);
			}
		}
		const skill = state.skill?.name;
		if (skill !== this.shownSkill) {
			this.shownSkill = skill;
			if (skill !== undefined) {
				this.info(`Skill attached to your next message: ${visible(skill)}`);
			}
		}
		if (state.pending && state.pending.id !== this.lastPending) {
			this.lastPending = state.pending.id;
			this.options.onPending?.(state.pending);
		}
		if (!state.running && state.checkpoint && state.checkpoint.id !== this.lastCheckpoint) {
			this.lastCheckpoint = state.checkpoint.id;
			this.printCheckpoint(state.checkpoint);
		}
	}

	private onItem(item: TranscriptItem): void {
		switch (item.kind) {
			case 'message': {
				const { id, role, content } = item.message;
				if (this.seen.has(id)) {
					return;
				}
				this.seen.add(id);
				if (role === 'user') {
					const echo = this.echoes.indexOf(content.trim());
					if (echo >= 0) {
						this.echoes.splice(echo, 1);
						return;
					}
					this.line(this.options.out, `${this.paint('1', 'You')}: ${stripControl(content)}`);
				} else if (!this.finished.has(id)) {
					this.endLine();
					this.write(this.options.out, `\n${stripControl(content)}\n`);
				}
				return;
			}
			case 'tool': {
				if (this.seen.has(item.id)) {
					return;
				}
				this.seen.add(item.id);
				if (item.state !== 'running' && item.state !== 'waiting') {
					this.toolEnds.add(item.id);
					this.printToolEnd(item);
				}
				return;
			}
			case 'notice':
			case 'error': {
				if (this.seen.has(item.id)) {
					return;
				}
				this.seen.add(item.id);
				this.line(item.kind === 'error' ? this.options.err : this.infoSink, item.kind === 'error' ? this.paint('31', `error: ${stripControl(item.text)}`) : this.paint('2', stripControl(item.text)));
				return;
			}
		}
	}

	private printCheckpoint(checkpoint: CheckpointView): void {
		const names = checkpoint.files.slice(0, 5).map((f) => visible(f.path)).join(', ');
		const more = checkpoint.files.length > 5 ? ` and ${checkpoint.files.length - 5} more` : '';
		const extra = checkpoint.commandRan || checkpoint.mcpRan ? ' Commands and MCP tools are not undone.' : '';
		this.info(`Changed ${checkpoint.files.length} ${checkpoint.files.length === 1 ? 'file' : 'files'}: ${names}${more}. Type /undo to put ${checkpoint.files.length === 1 ? 'it' : 'them'} back.${extra}`);
	}

	private printHistory(history: NonNullable<PanelState['history']>): void {
		if (history.error) {
			this.line(this.options.err, this.paint('31', stripControl(history.error)));
		}
		if (!history.enabled) {
			this.info('Saving conversations is off here (an untrusted folder, or history.enabled is false).');
			return;
		}
		if (history.entries.length === 0) {
			this.info('No saved conversations in this folder.');
			return;
		}
		history.entries.forEach((entry, i) => {
			const when = new Date(entry.updatedAt).toISOString().slice(0, 16).replace('T', ' ');
			this.raw([`  ${i + 1}. ${stripControl(entry.title)}  (${entry.messages} messages, ${when})`]);
		});
		this.info('Open one with /open N.');
	}
}
