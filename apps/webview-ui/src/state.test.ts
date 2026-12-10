import { describe, expect, it } from 'vitest';
import { panelState } from './fixtures';
import { reduce } from './state';

describe('reduce', () => {
	it('focus_chat leaves the conversation state exactly as it was', () => {
		const state = panelState({ running: true, transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Hi' } }] });
		expect(reduce(state, { type: 'focus_chat' })).toBe(state);
		expect(reduce(undefined, { type: 'focus_chat' })).toBeUndefined();
	});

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

	it('puts a tool card in order between messages and moves it from running to done', () => {
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ running: true, transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Hi' } }] }) });
		s = reduce(s, { type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'Let me look' } });
		s = reduce(s, { type: 'event', event: { type: 'tool_call', call: { id: 'c1', name: 'read_file', input: {} }, summary: 'Read src/app.ts' } });
		expect(s?.transcript.map((i) => i.kind)).toEqual(['message', 'message', 'tool']);
		expect(s?.transcript[2]).toEqual({ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read src/app.ts', state: 'running' });
		s = reduce(s, { type: 'event', event: { type: 'tool_result', result: { callId: 'c1', ok: true, output: '' } } });
		s = reduce(s, { type: 'event', event: { type: 'message_delta', messageId: 'a2', text: 'Done' } });
		expect(s?.transcript.map((i) => (i.kind === 'tool' ? `tool:${i.state}` : i.kind))).toEqual(['message', 'message', 'tool:done', 'message']);
		expect(s?.running).toBe(true);
	});

	it('shows the reason on a failed card and the refused and cancelled states', () => {
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ running: true }) });
		for (const id of ['c1', 'c2', 'c3']) {
			s = reduce(s, { type: 'event', event: { type: 'tool_call', call: { id, name: 'read_file', input: {} }, summary: `Read ${id}` } });
		}
		s = reduce(s, { type: 'event', event: { type: 'tool_result', result: { callId: 'c1', ok: false, output: 'Not found: c1' } } });
		s = reduce(s, { type: 'event', event: { type: 'tool_result', result: { callId: 'c2', ok: false, output: 'excluded', code: 'refused' } } });
		s = reduce(s, { type: 'event', event: { type: 'tool_result', result: { callId: 'c3', ok: false, output: 'Cancelled.', code: 'cancelled' } } });
		expect(s?.transcript).toEqual([
			expect.objectContaining({ id: 'c1', state: 'failed', detail: 'Not found: c1' }),
			expect.objectContaining({ id: 'c2', state: 'refused', detail: 'excluded' }),
			expect.objectContaining({ id: 'c3', state: 'cancelled' }),
		]);
	});

	it('a tool event before the first snapshot is ignored', () => {
		expect(reduce(undefined, { type: 'event', event: { type: 'tool_call', call: { id: 'c1', name: 'x', input: {} }, summary: 'x' } })).toBeUndefined();
	});

	it('a snapshot taken mid-turn brings the cards with it, and a state at the end replaces them', () => {
		const mid = panelState({
			running: true,
			transcript: [
				{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Go' } },
				{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read a.ts', state: 'running' },
			],
		});
		let s = reduce(undefined, { type: 'snapshot', state: mid });
		s = reduce(s, { type: 'event', event: { type: 'tool_result', result: { callId: 'c1', ok: true, output: '' } } });
		expect(s?.transcript[1]).toEqual(expect.objectContaining({ state: 'done' }));
		s = reduce(s, { type: 'state', state: panelState({ transcript: [{ kind: 'notice', id: 'n1', text: 'Step limit reached' }] }) });
		expect(s?.transcript).toEqual([{ kind: 'notice', id: 'n1', text: 'Step limit reached' }]);
	});

	it('pending follows the host: a snapshot brings it, events leave it alone, and a state without it clears it', () => {
		const pending = { kind: 'approval' as const, id: 'r1', callId: 'c1', title: 'Read .env', path: '.env' };
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ running: true, pending }) });
		expect(s?.pending).toEqual(pending);
		s = reduce(s, { type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'Hi' } });
		s = reduce(s, { type: 'event', event: { type: 'tool_call', call: { id: 'c2', name: 'read_file', input: {} }, summary: 'Read x' } });
		expect(s?.pending).toEqual(pending);
		s = reduce(s, { type: 'state', state: panelState({ running: true }) });
		expect(s?.pending).toBeUndefined();
	});

	it('autoApprove follows the host: a snapshot brings it, events leave it alone, a state without it clears it, and a card keeps its mark', () => {
		const autoApprove = { kinds: ['edit_file' as const], paused: true };
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ autoApprove, transcript: [{ kind: 'tool', id: 'c1', name: 'edit_file', summary: 'Edit a', state: 'running', auto: true }] }) });
		expect(s?.autoApprove).toEqual(autoApprove);
		s = reduce(s, { type: 'event', event: { type: 'tool_result', result: { callId: 'c1', ok: true, output: '' } } });
		expect(s?.autoApprove).toEqual(autoApprove);
		expect(s?.transcript[0]).toEqual(expect.objectContaining({ state: 'done', auto: true }));
		s = reduce(s, { type: 'state', state: panelState({}) });
		expect(s?.autoApprove).toBeUndefined();
	});

	it('history follows the host: a snapshot brings the list, events leave it alone, and a state without it closes it', () => {
		const history = { entries: [{ id: 'c1', title: 't', updatedAt: 1, messages: 2 }], enabled: true };
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ history }) });
		expect(s?.history).toEqual(history);
		s = reduce(s, { type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'Hi' } });
		expect(s?.history).toEqual(history);
		s = reduce(s, { type: 'state', state: panelState({}) });
		expect(s?.history).toBeUndefined();
	});

	it('mentions follow the host, and a search answer does not change the conversation state', () => {
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ mentions: ['src/app.ts'] }) });
		expect(s?.mentions).toEqual(['src/app.ts']);
		const before = s;
		s = reduce(s, { type: 'mention_results', id: 3, paths: ['x.ts'], incomplete: false });
		expect(s).toBe(before);
		s = reduce(s, { type: 'state', state: panelState({}) });
		expect(s?.mentions).toEqual([]);
	});

	it('the chosen skill follows the host, and a skill search answer does not change the conversation state', () => {
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ skill: { name: 'alpha' } }) });
		expect(s?.skill).toEqual({ name: 'alpha' });
		const before = s;
		s = reduce(s, { type: 'skill_results', id: 3, skills: [{ name: 'beta', description: 'x' }] });
		expect(s).toBe(before);
		s = reduce(s, { type: 'skill_results', id: 4, skills: [], reason: 'Skills need a trusted workspace.' });
		expect(s).toBe(before);
		s = reduce(s, { type: 'state', state: panelState({}) });
		expect(s?.skill).toBeUndefined();
	});

	it('a skill search answer before the first snapshot changes nothing', () => {
		expect(reduce(undefined, { type: 'skill_results', id: 1, skills: [] })).toBeUndefined();
	});

	it('a done event does not clear a request the host still shows: only the host decides', () => {
		const pending = { kind: 'question' as const, id: 'q1', callId: 'c1', question: 'Which?', options: [], shortened: false };
		let s = reduce(undefined, { type: 'snapshot', state: panelState({ running: true, pending }) });
		s = reduce(s, { type: 'event', event: { type: 'done', reason: 'completed' } });
		expect(s?.pending).toEqual(pending);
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
