import { EDITOR_ONLY_NOTICE, checkMention, type ChatController } from '@mittr/host';
import { KEY_PROVIDER_IDS, MODE_IDS, PROVIDER_IDS, isModeId, type PendingRequest, type ProviderId } from '@mittr/protocol';
import { INTERRUPTED, type LineSource } from './lines';
import { describePending, type Renderer } from './render';
import { stripControl, visible } from './sanitize';

export const HELP = `Type a message and press Enter to send it. Commands:
  /help                       this help
  /new                        start a new chat
  /mode [code|architect|debug]   show or change the mode
  /model [provider/]name      show or change the model (providers: ${KEY_PROVIDER_IDS.join(', ')})
  /add NAME, /drop PATH       attach a file to your next message (NAME can be part of a name;
                              matches are numbered, then /add N picks one), or take it off
  /skill [NAME]               list the skills of this folder, or attach one to your next message
  /undo                       put back the files the last reply changed
  /history                    list saved conversations;  /open N  opens one
  /stop                       stop a running reply (Ctrl-C does the same)
  /quit                       leave (Ctrl-D does the same)
A line that starts with // is sent as a message that starts with one slash.`;

export interface ReplOptions {
	controller: ChatController;
	renderer: Renderer;
	lines: LineSource;
	/** Whether anyone can be asked: false in one-shot mode with no terminal. */
	canAsk: boolean;
}

/** A description on one line, cleaned for a terminal and cut so a long one does not fill the screen. */
const oneLine = (text: string): string => {
	const flat = stripControl(text).replace(/\s+/g, ' ').trim();
	return flat.length > 80 ? `${flat.slice(0, 79)}…` : flat;
};

/** `y` or `yes`, typed by the user. Anything else, including nothing, is no. */
export const isYes = (line: string): boolean => /^y(es)?$/i.test(line.trim());

/**
 * The terminal's side of the conversation: lines in, the controller's messages out. Only what the user types at
 * a prompt answers a request; what the model wrote never does.
 */
export class Repl {
	private running = false;
	private quit = false;
	/** Set when input ended while a request was waiting, so the session leaves after rejecting it. */
	private inputEnded = false;
	private lastInterrupt = 0;
	/** The files the last `/add` listed, numbered from 1; a bare number picks one while this is set. */
	private matches: string[] | undefined;
	private searchId = 0;

	constructor(private readonly options: ReplOptions) {}

	get done(): boolean {
		return this.quit || this.inputEnded;
	}

	/** Whether a reply is running now. */
	get busy(): boolean {
		return this.running;
	}

	/** Called by the renderer for each new request. */
	async answer(pending: PendingRequest): Promise<void> {
		const { controller, renderer, lines, canAsk } = this.options;
		renderer.raw(['', ...describePending(pending)]);
		if (!canAsk) {
			renderer.raw(['Nobody can be asked here, so this was rejected.']);
			await this.reply(pending, undefined);
			return;
		}
		if (pending.kind === 'approval') {
			const line = await lines.ask('Approve? [y/N] ');
			if (line === null) {
				this.inputEnded = true;
			}
			await controller.handle({ type: 'approval_response', id: pending.id, decision: typeof line === 'string' && isYes(line) ? 'approve' : 'reject' });
			return;
		}
		const line = await lines.ask('Answer (empty to decline): ');
		if (line === null) {
			this.inputEnded = true;
		}
		let answer: string | undefined;
		if (typeof line === 'string' && line.trim() !== '') {
			const n = Number(line.trim());
			answer = Number.isInteger(n) && n >= 1 && n <= pending.options.length ? pending.options[n - 1] : line.trim();
		}
		await this.reply(pending, answer);
	}

	private async reply(pending: PendingRequest, answer: string | undefined): Promise<void> {
		const { controller } = this.options;
		if (pending.kind === 'approval') {
			await controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
		} else {
			await controller.handle({ type: 'question_response', id: pending.id, ...(answer === undefined ? {} : { answer }) });
		}
	}

	/** Ctrl-C: stops a running reply; at an idle prompt, says how to leave and leaves on a second press. Returns true to leave. */
	interrupt(now: number = Date.now()): boolean {
		const { controller, renderer, lines } = this.options;
		if (this.running) {
			lines.interrupt();
			void controller.handle({ type: 'stop' });
			return false;
		}
		if (now - this.lastInterrupt < 2_000) {
			return true;
		}
		this.lastInterrupt = now;
		renderer.info('(Press Ctrl-C again, or Ctrl-D, or type /quit to leave.)');
		return false;
	}

	/** Handles one line the user typed: a command, or a message. */
	async handleLine(raw: string): Promise<void> {
		const line = raw.trim();
		if (line === '') {
			return;
		}
		if (line.startsWith('/') && !line.startsWith('//')) {
			await this.command(line);
			return;
		}
		await this.send(line.startsWith('//') ? line.slice(1) : line);
	}

	/** Sends a message, whatever it looks like (a one-shot prompt may start with a slash). */
	async send(text: string): Promise<void> {
		const { controller, renderer } = this.options;
		renderer.expectEcho(text);
		this.matches = undefined;
		this.running = true;
		try {
			await controller.handle({ type: 'send', text });
		} finally {
			this.running = false;
		}
	}

	/**
	 * `/add TEXT`: a number picks from the list shown last; otherwise the host's own file search is asked. An exact
	 * path or a single match is attached; several are listed, numbered; none is said so. When the host's list may
	 * be incomplete (a very large folder), the text is still handed to the host as a path, as before.
	 */
	private async add(arg: string): Promise<void> {
		const { controller, renderer } = this.options;
		if (this.matches && /^[0-9]+$/.test(arg)) {
			const n = Number(arg);
			if (n < 1 || n > this.matches.length) {
				renderer.info(`Give a number from 1 to ${this.matches.length}.`);
				return;
			}
			const chosen = this.matches[n - 1];
			this.matches = undefined;
			await controller.handle({ type: 'mention_add', path: chosen });
			return;
		}
		const id = ++this.searchId;
		await controller.handle({ type: 'mention_search', id, query: arg });
		const answer = renderer.mentionResults?.id === id ? renderer.mentionResults : { paths: [] as string[], incomplete: true };
		const exact = answer.paths.includes(arg) ? arg : undefined;
		const found = exact ? [exact] : answer.paths;
		this.matches = undefined;
		if (found.length === 1) {
			await controller.handle({ type: 'mention_add', path: found[0] });
		} else if (found.length > 1) {
			this.matches = found;
			renderer.raw([
				`Files matching "${stripControl(arg).slice(0, 60)}" (type /add N to attach one):`,
				...found.map((path, i) => `  ${i + 1}) ${visible(path)}`),
				...(answer.incomplete ? ['(The folder is large, so this list may be incomplete.)'] : []),
			]);
		} else if (answer.incomplete) {
			await controller.handle({ type: 'mention_add', path: arg });
		} else {
			// Nothing matches. A name the host would refuse (a secret file, say) is explained as the host does.
			const checked = checkMention(arg);
			renderer.info(checked.ok ? `No file matches "${stripControl(arg).slice(0, 60)}".` : stripControl(checked.notice));
		}
	}

	/**
	 * `/skill` lists what the host offers and attaches nothing. `/skill NAME` attaches a listed skill: the name is
	 * looked up in the host's own list first, so a name that is not listed (or a folder that is not trusted) is
	 * reported here and nothing is sent to the host. Everything printed from a skill is cleaned for the terminal.
	 */
	private async skill(arg: string): Promise<void> {
		const { controller, renderer } = this.options;
		const id = ++this.searchId;
		await controller.handle({ type: 'skill_search', id, query: '' });
		const answer = renderer.skillResults?.id === id ? renderer.skillResults : undefined;
		if (!answer) {
			renderer.info('Skills are not available here.');
			return;
		}
		if (answer.reason) {
			renderer.info(answer.reason.toLowerCase().includes('trusted') ? 'Skills need a trusted folder, so none are listed or attached.' : stripControl(answer.reason));
			return;
		}
		if (arg === '') {
			if (answer.skills.length === 0) {
				renderer.info('No skills found in .agents/skills/.');
				return;
			}
			renderer.raw(['Skills (type /skill NAME to attach one to your next message):', ...answer.skills.map((s) => `  ${visible(s.name)}  ${oneLine(s.description)}`)]);
			return;
		}
		// The name must match a listed one exactly, as in the / picker and in the host's own check.
		const name = arg;
		if (!answer.skills.some((s) => s.name === name)) {
			renderer.info(`There is no skill named ${stripControl(arg).slice(0, 60)}. Type /skill to list them.`);
			return;
		}
		// The renderer says "Skill attached to your next message" when the host's state shows the chip, so this line
		// says nothing of its own: if the host refuses the name (for example the trust changed), no false line is printed.
		await controller.handle({ type: 'skill_add', name });
	}

	private async command(line: string): Promise<void> {
		const { controller, renderer, lines } = this.options;
		const space = line.indexOf(' ');
		const name = (space === -1 ? line : line.slice(0, space)).slice(1).toLowerCase();
		const arg = space === -1 ? '' : line.slice(space + 1).trim();
		const state = renderer.state;
		switch (name) {
			case 'help':
				renderer.raw(HELP.split('\n'));
				return;
			case 'quit':
			case 'exit':
				this.quit = true;
				return;
			case 'new':
				this.matches = undefined;
				await controller.handle({ type: 'new_chat' });
				renderer.info('Started a new chat.');
				return;
			case 'mode': {
				if (arg === '') {
					renderer.info(`Mode: ${state?.mode ?? 'code'}. Modes: ${MODE_IDS.join(', ')}.`);
					return;
				}
				if (!isModeId(arg)) {
					renderer.info(`Unknown mode "${stripControl(arg).slice(0, 30)}". Modes: ${MODE_IDS.join(', ')}.`);
					return;
				}
				await controller.handle({ type: 'set_mode', mode: arg });
				renderer.info(`Mode: ${arg}.`);
				return;
			}
			case 'model': {
				if (arg === '') {
					renderer.info(`Provider: ${state?.provider ?? '?'}, model: ${stripControl(state?.model ?? '') || '(none)'}.`);
					return;
				}
				const slash = arg.indexOf('/');
				const prefix = slash === -1 ? '' : arg.slice(0, slash);
				const provider = (PROVIDER_IDS as readonly string[]).includes(prefix) ? (prefix as ProviderId) : (state?.provider ?? 'anthropic');
				const model = (PROVIDER_IDS as readonly string[]).includes(prefix) ? arg.slice(slash + 1) : arg;
				if (provider === 'mittr') {
					renderer.info(EDITOR_ONLY_NOTICE);
					return;
				}
				if (model.trim() === '') {
					renderer.info('Give a model name, for example /model claude-sonnet-5-5.');
					return;
				}
				await controller.handle({ type: 'set_model', provider, model });
				renderer.info(`Provider: ${provider}, model: ${stripControl(model.trim())}.`);
				return;
			}
			case 'add':
			case 'drop': {
				if (arg === '') {
					renderer.info(`Give a path, for example /${name} src/app.ts.`);
					return;
				}
				if (name === 'drop') {
					await controller.handle({ type: 'mention_remove', path: arg });
				} else {
					await this.add(arg);
				}
				return;
			}
			case 'skill':
				await this.skill(arg);
				return;
			case 'undo': {
				const checkpoint = state?.checkpoint;
				if (!checkpoint) {
					renderer.info('Nothing to undo.');
					return;
				}
				renderer.raw(['Undo will:', ...checkpoint.files.map((f) => `  ${f.action === 'restore' ? 'put back' : 'delete the new file'} ${visible(f.path)}`), ...(checkpoint.commandRan || checkpoint.mcpRan ? ['Commands and MCP tools that ran are not undone.'] : [])]);
				if (!this.options.canAsk) {
					renderer.info('Nobody can be asked here, so nothing was undone.');
					return;
				}
				const answer = await lines.ask('Undo these changes? [y/N] ');
				if (typeof answer === 'string' && isYes(answer)) {
					await controller.handle({ type: 'undo_changes', id: checkpoint.id });
				} else {
					renderer.info('Nothing was undone.');
				}
				return;
			}
			case 'history':
				await controller.handle({ type: 'history_show' });
				return;
			case 'open': {
				const n = Number(arg);
				const entries = state?.history?.entries ?? [];
				if (!Number.isInteger(n) || n < 1 || n > entries.length) {
					renderer.info(entries.length === 0 ? 'Type /history first to list saved conversations.' : `Give a number from 1 to ${entries.length}.`);
					return;
				}
				await controller.handle({ type: 'history_open', id: entries[n - 1].id });
				return;
			}
			case 'stop':
				renderer.info(this.running ? 'Stopping.' : 'Nothing is running.');
				if (this.running) {
					await controller.handle({ type: 'stop' });
				}
				return;
			default:
				renderer.info(`Unknown command: /${stripControl(name).slice(0, 30)}. Type /help.`);
		}
	}

	/** Reads lines until the user leaves or input ends. */
	async run(promptText: () => string): Promise<void> {
		const { lines } = this.options;
		while (!this.done) {
			const line = await lines.ask(promptText());
			if (line === null) {
				return;
			}
			if (line === INTERRUPTED) {
				continue;
			}
			await this.handleLine(line);
		}
	}
}
