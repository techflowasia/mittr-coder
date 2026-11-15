import { TerminalError } from '../errors';
import type { RunOptions, RunResult, TerminalPort } from '../ports';

/** What one scripted run does: finish with a result, wait for the stop, never end, or fail to start. */
export type TerminalStep =
	| Partial<RunResult>
	| 'wait-for-stop'
	| 'never'
	| { startError: string };

export interface RecordedRun {
	command: string;
	options: RunOptions;
}

/** Scripted TerminalPort for tests. Records every run with its options. */
export class FakeTerminal implements TerminalPort {
	readonly runs: RecordedRun[] = [];
	private index = 0;

	constructor(private readonly steps: TerminalStep[]) {}

	async run(command: string, options: RunOptions): Promise<RunResult> {
		this.runs.push({ command, options });
		const step = this.steps[this.index++];
		if (step === undefined) {
			throw new Error(`FakeTerminal has no scripted step for run ${this.runs.length}.`);
		}
		if (step === 'never') {
			return new Promise<RunResult>(() => undefined);
		}
		if (step === 'wait-for-stop') {
			await new Promise<void>((resolve) => {
				if (options.signal.aborted) {
					resolve();
				} else {
					options.signal.addEventListener('abort', () => resolve(), { once: true });
				}
			});
			return { exitCode: null, output: '', omitted: 0, timedOut: false, cancelled: true };
		}
		if ('startError' in step) {
			throw new TerminalError(step.startError);
		}
		return { exitCode: 0, output: '', omitted: 0, timedOut: false, cancelled: false, ...step };
	}
}
