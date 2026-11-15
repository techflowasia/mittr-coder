import type { DiffLine, DiffView } from '@mittr/protocol';

/** Unchanged lines shown on each side of a change. */
export const DIFF_CONTEXT_LINES = 3;
/** Most lines a diff view holds, counting context and gap marks. */
export const DIFF_MAX_LINES = 200;
/** Longest line text kept; a longer line is cut and flagged. */
export const DIFF_MAX_LINE_CHARS = 200;

function shown(text: string): DiffLine['text'] {
	return text.length > DIFF_MAX_LINE_CHARS ? text.slice(0, DIFF_MAX_LINE_CHARS) : text;
}

function line(kind: DiffLine['kind'], text: string): DiffLine {
	return text.length > DIFF_MAX_LINE_CHARS ? { kind, text: shown(text), shortened: true } : { kind, text };
}

function linesOf(text: string): string[] {
	return text === '' ? [] : text.split('\n');
}

/**
 * Works out how `newText` differs from `oldText` as one contiguous change: the lines both texts share at the
 * start and at the end are kept as context, and what lies between is removed and added. That is exact for an
 * edit that replaces one piece of text, which is all the edit tools do. Pure; the result is what the user is
 * shown, so it is made here from the two texts and never from anything the assistant said.
 */
export function makeDiff(oldText: string, newText: string): DiffView {
	const before = linesOf(oldText);
	const after = linesOf(newText);
	let prefix = 0;
	while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) {
		prefix++;
	}
	let suffix = 0;
	while (
		suffix < before.length - prefix &&
		suffix < after.length - prefix &&
		before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
	) {
		suffix++;
	}
	const removed = before.slice(prefix, before.length - suffix);
	const added = after.slice(prefix, after.length - suffix);

	const lines: DiffLine[] = [];
	const contextBefore = Math.min(prefix, DIFF_CONTEXT_LINES);
	const contextAfter = Math.min(suffix, DIFF_CONTEXT_LINES);
	if (prefix > contextBefore) {
		lines.push({ kind: 'gap', text: '' });
	}
	for (const text of before.slice(prefix - contextBefore, prefix)) {
		lines.push(line('context', text));
	}
	// The change lines get what the context and gap marks leave of the line budget.
	const reserved = lines.length + contextAfter + (suffix > contextAfter ? 1 : 0);
	const room = Math.max(0, DIFF_MAX_LINES - reserved);
	const changed: DiffLine[] = [...removed.map((t) => line('remove', t)), ...added.map((t) => line('add', t))];
	lines.push(...changed.slice(0, room));
	const omitted = Math.max(0, changed.length - room);
	for (const text of after.slice(after.length - suffix, after.length - suffix + contextAfter)) {
		lines.push(line('context', text));
	}
	if (suffix > contextAfter) {
		lines.push({ kind: 'gap', text: '' });
	}
	return { lines, added: added.length, removed: removed.length, omitted };
}
