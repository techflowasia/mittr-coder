import type { HistoryMessage } from '@mittr/protocol';

/** Copies a conversation so later changes to the copy or the original cannot affect each other. */
export function cloneHistory(messages: readonly HistoryMessage[]): HistoryMessage[] {
	return messages.map((m) =>
		m.role === 'assistant' && m.toolCalls ? { ...m, toolCalls: m.toolCalls.map((c) => ({ ...c })) } : { ...m }
	);
}
