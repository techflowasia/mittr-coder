import type { CondenseReport } from '@mittr/protocol';

const count = (n: number): string => n.toLocaleString('en-US');
const plural = (n: number, one: string, many: string): string => `${count(n)} ${n === 1 ? one : many}`;

/**
 * What the user is told when a conversation was condensed: what was done, the size estimate before and after
 * against the context window, and that a summary used an extra request (or could not be written).
 */
export function describeCondense(report: CondenseReport): string {
	const done: string[] = [];
	if (report.trimmedResults > 0) {
		done.push(`${plural(report.trimmedResults, 'old tool result was', 'old tool results were')} shortened`);
	}
	if (report.summarizedMessages > 0) {
		done.push(`${plural(report.summarizedMessages, 'earlier message was', 'earlier messages were')} summarized (this used one extra request to the model)`);
	}
	if (report.summaryFailed) {
		done.push('earlier messages could not be summarized because the summary request failed');
	}
	const what = done.length > 0 ? done.join(', and ') : 'nothing needed to be removed';
	return `The conversation was condensed to fit the model's context window: ${what}. Estimated size: about ${count(report.tokensBefore)} → ${count(report.tokensAfter)} of ${count(report.window)} tokens. Everything is still on screen; the model no longer sees the removed text.`;
}
