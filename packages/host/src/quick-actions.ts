import { formatDiagnostic, selectDiagnostics, type DiagnosticItem } from '@mittr/core';
import { CONTEXT_LIMIT, truncateToLimit, type Attachment } from './context';

/** The editor quick actions. Adding one is a row here, a command and a menu entry in the extension's manifest. */
export type QuickActionId = 'explain' | 'fix';

export const QUICK_ACTIONS: Readonly<Record<QuickActionId, { prompt: string; problems: boolean }>> = {
	explain: { prompt: 'Explain what the selected code does, step by step.', problems: false },
	fix: { prompt: 'Find and fix the problems in the selected code. Explain the fix before changing any file.', problems: true },
};

export function isQuickActionId(value: unknown): value is QuickActionId {
	return value === 'explain' || value === 'fix';
}

export const NO_PROBLEMS = 'The editor reported no errors or warnings for these lines.';

/**
 * The errors and warnings on the selected lines of `path`, written one per line, with the same filtering and limits as
 * `get_diagnostics`. `count` is how many are listed.
 */
export function formatProblems(items: readonly DiagnosticItem[], path: string, fromLine: number, toLine: number): { text: string; count: number } {
	const { shown, total } = selectDiagnostics(items, { path, severity: 'warning', fromLine, toLine });
	if (shown.length === 0) {
		return { text: NO_PROBLEMS, count: 0 };
	}
	const more = total > shown.length ? `\n[${total - shown.length} more are not listed.]` : '';
	return { text: `Errors and warnings the editor reports for these lines:\n${shown.map(formatDiagnostic).join('\n')}${more}`, count: shown.length };
}

/** What a quick action pinned: the captured selection and, for Fix, the problems on its lines. */
export interface PinnedContext {
	selection: Attachment;
	problems?: Attachment & { count: number };
}

/**
 * Builds the pinned attachments from what was captured, cut so that they fit the shared limit with the selection
 * first and the problems after it. Mentions get what is left when the message is sent.
 */
export function pinContext(
	captured: { path: string; text: string; startLine: number; endLine: number },
	problems: readonly DiagnosticItem[] | undefined,
	limit = CONTEXT_LIMIT
): PinnedContext {
	const cut = truncateToLimit(captured.text, limit);
	const selection: Attachment = {
		kind: 'selection',
		path: captured.path,
		startLine: captured.startLine,
		endLine: captured.endLine,
		truncated: cut.truncated,
		content: cut.text,
	};
	if (!problems) {
		return { selection };
	}
	const listed = formatProblems(problems, captured.path, captured.startLine, captured.endLine);
	const room = Math.max(0, limit - selection.content.length);
	const problemsCut = truncateToLimit(listed.text, room);
	return {
		selection,
		problems: {
			kind: 'problems',
			path: captured.path,
			startLine: captured.startLine,
			endLine: captured.endLine,
			truncated: problemsCut.truncated,
			content: problemsCut.text,
			count: listed.count,
		},
	};
}
