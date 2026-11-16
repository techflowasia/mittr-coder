/**
 * Making text safe for a terminal. A terminal acts on escape sequences: they can move the cursor and overwrite what
 * is on screen, set the window title, write to the clipboard (OSC 52), or open links. Anything a model, a file, a
 * tool result, an MCP server, or a saved conversation can influence is therefore cleaned before it is printed.
 */

const OSC = /\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/g;
const STRING_SEQUENCE = /\u001B[PX^_][^\u001B]*(?:\u001B\\)?/g;
const CSI = /\u001B\[[0-?]*[ -/]*[@-~]/g;
const OSC_UNFINISHED = /\u001B\][^\u0007\u001B]*$/;
const CSI_UNFINISHED = /\u001B\[[0-?]*[ -/]*$/;
const OTHER_ESCAPE = /\u001B[@-Z\\-_]/g;
/** Control characters other than line break and tab, including ESC, DEL and the C1 range. */
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
/** Characters that change the direction text is drawn in, which can make text read as something else. */
const DIRECTION = /[\u202A-\u202E\u2066-\u2069]/g;

/** Removes escape sequences, control characters (a carriage return becomes a line break), and direction overrides. */
export function stripControl(text: string): string {
	return text
		.replace(OSC, '')
		.replace(STRING_SEQUENCE, '')
		.replace(CSI, '')
		.replace(OSC_UNFINISHED, '')
		.replace(CSI_UNFINISHED, '')
		.replace(OTHER_ESCAPE, '')
		.replace(/\r\n/g, '\n')
		.replace(/\r/g, '\n')
		.replace(CONTROL, '')
		.replace(DIRECTION, '');
}

/** Where an escape sequence at the end of `text` has begun but not ended, or -1. */
function unfinishedStart(text: string): number {
	const at = text.lastIndexOf('\u001B');
	if (at < 0) {
		return -1;
	}
	const rest = text.slice(at);
	if (rest.length === 1) {
		return at;
	}
	switch (rest[1]) {
		case '[':
			return /^\u001B\[[0-?]*[ -/]*[@-~]/.test(rest) ? -1 : at;
		case ']':
			return /^\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/.test(rest) ? -1 : at;
		case 'P':
		case 'X':
		case '^':
		case '_':
			return /^\u001B[PX^_][^\u001B]*\u001B\\/.test(rest) ? -1 : at;
		default:
			return -1;
	}
}

/** The most an unfinished escape sequence is held back for; beyond it the held text is dropped. */
const HOLD_LIMIT = 4_096;

/**
 * `stripControl` for text that arrives in pieces: an escape sequence split across two pieces is still removed
 * whole, because the start of an unfinished one is held back until its end arrives.
 */
export class StreamSanitizer {
	private held = '';

	push(piece: string): string {
		const text = this.held + piece;
		this.held = '';
		let start = unfinishedStart(text);
		// A carriage return at the end may be the first half of a CRLF, so it waits for what follows.
		if (start < 0 && text.endsWith('\r')) {
			start = text.length - 1;
		}
		if (start < 0) {
			return stripControl(text);
		}
		const tail = text.slice(start);
		if (tail.length <= HOLD_LIMIT) {
			this.held = tail;
		}
		return stripControl(text.slice(0, start));
	}

	/** What is left at the end, cleaned. An unfinished sequence is dropped. */
	flush(): string {
		const rest = stripControl(this.held);
		this.held = '';
		return rest;
	}
}

const UNPRINTABLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/**
 * For what the user is asked to approve: anything that cannot be seen (control and escape characters, direction
 * overrides, zero-width characters) is shown as a visible escape such as `\u202E`, so nothing is dropped from what
 * they approve and a hidden character can be noticed. Line breaks and tabs are kept.
 */
export function visible(text: string): string {
	return text.replace(UNPRINTABLE, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}
