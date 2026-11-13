import { describe, expect, it } from 'vitest';
import { panelState } from './fixtures';
import { reduce } from './state';

describe('reduce', () => {
	it('ignores events before the first snapshot', () => {
		expect(reduce(undefined, { type: 'event', event: { type: 'done', reason: 'completed' } })).toBeUndefined();
	});

	it('streams deltas into one assistant message, finalizes it, and stops running', () => {
		let s = reduce(undefined, {
			type: 'snapshot',
			state: panelState({
				running: true,
				transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Hi' } }],
			}),
		});
		s = reduce(s, { type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'Hel' } });
		s = reduce(s, { type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'lo' } });
		expect(s?.transcript.map((i) => (i.kind === 'message' ? i.message.content : '?'))).toEqual(['Hi', 'Hello']);
		s = reduce(s, {
			type: 'event',
			event: { type: 'message_done', message: { id: 'a1', role: 'assistant', content: 'Hello' } },
		});
		s = reduce(s, { type: 'event', event: { type: 'done', reason: 'completed' } });
		expect(s?.transcript).toHaveLength(2);
		expect(s?.running).toBe(false);
	});

	it('handles an empty reply', () => {
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ running: true }) });
		s = reduce(s, {
			type: 'event',
			event: { type: 'message_done', message: { id: 'a1', role: 'assistant', content: '' } },
		});
		s = reduce(s, { type: 'event', event: { type: 'done', reason: 'completed' } });
		expect(s?.transcript).toHaveLength(1);
		expect(s?.running).toBe(false);
	});

	it('shows an error item and then re-enables input on done', () => {
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ running: true }) });
		s = reduce(s, { type: 'event', event: { type: 'error', message: 'Bad credentials' } });
		s = reduce(s, { type: 'event', event: { type: 'done', reason: 'error' } });
		expect(s?.transcript).toEqual([expect.objectContaining({ kind: 'error', text: 'Bad credentials' })]);
		expect(s?.running).toBe(false);
	});

	it('a snapshot replaces the whole state', () => {
		const before = panelState({ model: 'old' });
		const s = reduce(before, { type: 'snapshot', state: panelState({ model: 'new' }) });
		expect(s?.model).toBe('new');
	});

	it('does not mutate the previous state', () => {
		const before = panelState({ transcript: [{ kind: 'message', message: { id: 'a1', role: 'assistant', content: 'x' } }] });
		reduce(before, { type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'y' } });
		expect(before.transcript[0]).toEqual({ kind: 'message', message: { id: 'a1', role: 'assistant', content: 'x' } });
	});
});
