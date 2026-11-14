import type { HistoryMessage } from '@mittr/protocol';

/**
 * The rule the vendors enforce: every tool call an assistant message makes is answered by a result before
 * anything else happens, and a result always answers a call that is waiting. Returns what is wrong, or
 * undefined when the history is acceptable to send to a provider.
 */
export function toolHistoryProblem(messages: readonly HistoryMessage[]): string | undefined {
	let waiting = new Set<string>();
	for (let i = 0; i < messages.length; i++) {
		const m = messages[i];
		if (m.role === 'tool') {
			if (!waiting.has(m.callId)) {
				return `message ${i}: a tool result for "${m.callId}" does not answer a waiting call`;
			}
			waiting.delete(m.callId);
			continue;
		}
		if (waiting.size > 0) {
			return `message ${i}: tool calls [${[...waiting].join(', ')}] have no result yet`;
		}
		if (m.role === 'assistant' && m.toolCalls) {
			waiting = new Set(m.toolCalls.map((c) => c.id));
		}
	}
	return waiting.size > 0 ? `the history ends with unanswered tool calls [${[...waiting].join(', ')}]` : undefined;
}
