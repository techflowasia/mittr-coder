import * as readline from 'readline';

/** What a read of one line can give: the line, the end of input, or an interruption (Ctrl-C). */
export const INTERRUPTED = Symbol('interrupted');
export type LineResult = string | null | typeof INTERRUPTED;

/** Where the user's lines come from. Only a line typed here ever answers a question or an approval. */
export interface LineSource {
	/** Shows `prompt` and waits for one line. `null` is the end of input. */
	ask(prompt: string): Promise<LineResult>;
	/** Ends a read that is waiting (Ctrl-C), so a request that was closed does not leave a prompt hanging. */
	interrupt(): void;
	close(): void;
}

/**
 * Lines from standard input, whether it is a terminal (with line editing) or a pipe (so a session can be
 * scripted and tested). Lines that arrive before they are asked for are kept in order.
 */
export class StdinLines implements LineSource {
	private readonly queue: string[] = [];
	private waiter: ((value: LineResult) => void) | undefined;
	private ended = false;
	private readonly rl: readline.Interface;

	constructor(
		input: NodeJS.ReadableStream,
		private readonly output: NodeJS.WritableStream,
		private readonly terminal: boolean,
		onSigint: () => void
	) {
		this.rl = readline.createInterface({ input, output, terminal, historySize: 100 });
		this.rl.on('line', (line) => {
			if (this.waiter) {
				const waiter = this.waiter;
				this.waiter = undefined;
				waiter(line);
			} else {
				this.queue.push(line);
			}
		});
		this.rl.on('close', () => {
			this.ended = true;
			const waiter = this.waiter;
			this.waiter = undefined;
			waiter?.(null);
		});
		this.rl.on('SIGINT', onSigint);
	}

	ask(prompt: string): Promise<LineResult> {
		const queued = this.queue.shift();
		if (queued !== undefined) {
			// A line that was piped in before it was asked for: show the prompt and the line, as a terminal would.
			if (!this.terminal) {
				this.output.write(`${prompt}${queued}\n`);
			}
			return Promise.resolve(queued);
		}
		if (this.ended) {
			return Promise.resolve(null);
		}
		this.rl.setPrompt(prompt);
		this.rl.prompt();
		return new Promise((resolve) => {
			this.waiter = resolve;
		});
	}

	interrupt(): void {
		const waiter = this.waiter;
		this.waiter = undefined;
		waiter?.(INTERRUPTED);
	}

	close(): void {
		this.rl.close();
	}
}

/** Lines given in advance, for tests: `null` once they run out. */
export class ScriptedLines implements LineSource {
	readonly prompts: string[] = [];
	private index = 0;

	constructor(private readonly lines: Array<string | null | typeof INTERRUPTED | Promise<string>>) {}

	async ask(prompt: string): Promise<LineResult> {
		this.prompts.push(prompt);
		const next = this.lines[this.index++];
		if (next === undefined) {
			return null;
		}
		return next instanceof Promise ? next : next;
	}

	interrupt(): void {
		// Lines given in advance are never waited for, so there is nothing to end.
	}

	close(): void {
		this.index = this.lines.length;
	}
}
