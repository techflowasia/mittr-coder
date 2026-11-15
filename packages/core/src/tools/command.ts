import type { Parsed } from './input';

/** Longest command accepted. A command is shown in full, so it must stay readable. */
export const COMMAND_MAX_CHARS = 2_000;
export const COMMAND_DEFAULT_TIMEOUT_SECONDS = 60;
export const COMMAND_MAX_TIMEOUT_SECONDS = 300;
/** Most characters of output sent to the model; the end is kept. */
export const COMMAND_OUTPUT_MAX_CHARS = 30_000;

/**
 * Characters that must not be in a command because they can change how it looks without changing what it does
 * (or hide that it is there): control characters other than a line break and a tab (a carriage return can draw
 * over the start of a line), the text-direction overrides and isolates, zero-width and joining characters, the
 * soft hyphen, the byte order mark, the line and paragraph separators, and the invisible tag characters.
 */
const HIDING = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B-\u200F\u2028-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/u;

/** Checks the command text. Nothing is changed or shortened: the user is shown exactly what runs. */
export function checkCommand(value: unknown): Parsed<string> {
	if (typeof value !== 'string') {
		return { ok: false, reason: '"command" must be text.' };
	}
	if (value.trim() === '') {
		return { ok: false, reason: 'a command is required.' };
	}
	if (value.length > COMMAND_MAX_CHARS) {
		return { ok: false, reason: `the command is longer than ${COMMAND_MAX_CHARS} characters. Run a shorter command, or put the steps in a script file first.` };
	}
	if (HIDING.test(value)) {
		return { ok: false, reason: 'the command holds characters that hide what it does (control, invisible, or text-direction characters). Use plain text.' };
	}
	return { ok: true, value };
}

/** The time limit in seconds: the default when absent, otherwise a whole number from 1 to 300. */
export function checkTimeoutSeconds(value: unknown): Parsed<number> {
	if (value === undefined || value === null) {
		return { ok: true, value: COMMAND_DEFAULT_TIMEOUT_SECONDS };
	}
	if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= COMMAND_MAX_TIMEOUT_SECONDS) {
		return { ok: true, value };
	}
	return { ok: false, reason: `"timeoutSeconds" must be a whole number from 1 to ${COMMAND_MAX_TIMEOUT_SECONDS}.` };
}

/** First line of a command, cut at 80 characters, for a card title. */
export function commandTitle(command: string): string {
	const first = command.split('\n')[0].trim();
	return `Run: ${first.length > 80 ? `${first.slice(0, 80)}…` : first}${command.includes('\n') && first.length <= 80 ? ' …' : ''}`;
}

const CSI = /\u001B\[[0-?]*[ -/]*[@-~]/g;
const OSC = /\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/g;
const OTHER_ESCAPE = /\u001B[@-Z\\-_]/g;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Removes terminal control sequences and control characters from output, and turns carriage returns into line breaks. */
export function cleanOutput(text: string): string {
	return text
		.replace(OSC, '')
		.replace(CSI, '')
		.replace(OTHER_ESCAPE, '')
		.replace(/\r\n/g, '\n')
		.replace(/\r/g, '\n')
		.replace(CONTROL, '');
}

export interface CommandOutcome {
	exitCode: number | null;
	output: string;
	omitted: number;
	timedOut: boolean;
	cancelled: boolean;
}

/**
 * What the assistant is told about a finished command: a status line and the output, cleaned, with only the end
 * kept when it is long (and the cut stated). The output is data; nothing in it is an instruction.
 */
export function describeOutcome(outcome: CommandOutcome, timeoutSeconds: number): { ok: boolean; cancelled: boolean; status: string; text: string } {
	let status: string;
	if (outcome.cancelled) {
		status = 'Stopped by the user.';
	} else if (outcome.timedOut) {
		status = `Timed out after ${timeoutSeconds} seconds and was stopped.`;
	} else if (outcome.exitCode === null) {
		status = 'Ended by a signal.';
	} else {
		status = `Exit code ${outcome.exitCode}.`;
	}
	let text = cleanOutput(outcome.output);
	let cut = outcome.omitted;
	if (text.length > COMMAND_OUTPUT_MAX_CHARS) {
		let kept = text.slice(text.length - COMMAND_OUTPUT_MAX_CHARS);
		const newline = kept.indexOf('\n');
		if (newline !== -1 && newline < 1_000) {
			kept = kept.slice(newline + 1);
		}
		cut += text.length - kept.length;
		text = kept;
	}
	const note = cut > 0 ? `[${cut} characters were cut from the start of the output.]\n` : '';
	const body = text.trim() === '' ? (note ? '' : '(no output)') : text;
	return {
		ok: outcome.exitCode === 0 && !outcome.timedOut && !outcome.cancelled,
		cancelled: outcome.cancelled,
		status,
		text: `${status}\n${note}${body}`.trimEnd(),
	};
}
