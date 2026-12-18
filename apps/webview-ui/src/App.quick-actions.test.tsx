import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ContextChip } from '@mittr/protocol';
import { App } from './App';
import { fakeHost, fromHost, panelState } from './fixtures';

const PROMPT = 'Explain what the selected code does, step by step.';
const results = (host: ReturnType<typeof fakeHost>) => host.posted.filter((m) => (m as { type: string }).type === 'draft_fill_result');
const pinned: ContextChip[] = [
	{ kind: 'pinned_selection', path: 'src/app.ts', startLine: 10, endLine: 20, truncated: false, enabled: true },
	{ kind: 'problems', path: 'src/app.ts', startLine: 10, endLine: 20, count: 2, truncated: false, enabled: true },
];
const approval = { kind: 'approval' as const, id: 'r1', callId: 'c1', title: 'Read .env', path: '.env', destination: { provider: 'openai-compatible' as const, host: 'gateway.example.com' } };

describe('App quick actions', () => {
	it('a fill into an empty box puts the text in, focuses it with the caret at the end, saves the draft, and answers applied', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		const box = screen.getByLabelText('Message') as HTMLTextAreaElement;
		expect(box).toHaveValue(PROMPT);
		expect(box).toHaveFocus();
		expect(box.selectionStart).toBe(PROMPT.length);
		expect(host.saved).toEqual({ draft: PROMPT });
		expect(results(host)).toEqual([{ type: 'draft_fill_result', id: 1, applied: true }]);
		expect(host.posted).not.toContainEqual(expect.objectContaining({ type: 'send' }));
	});

	it('a box with the user\'s text is left alone and the host is told it was not applied', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.type(screen.getByLabelText('Message'), 'my question');
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		expect(screen.getByLabelText('Message')).toHaveValue('my question');
		expect(results(host)).toEqual([{ type: 'draft_fill_result', id: 1, applied: false }]);
	});

	it('while an approval waits the box stays off, Reject keeps the focus, and the fill is not applied', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({
					running: true,
					transcript: [
						{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Show .env' } },
						{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read .env', state: 'waiting' },
					],
					pending: approval,
				}),
			})
		);
		const reject = screen.getByRole('button', { name: 'Reject' });
		expect(reject).toHaveFocus();
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		expect(screen.getByLabelText('Message')).toHaveValue('');
		expect(screen.getByLabelText('Message')).toBeDisabled();
		expect(reject).toHaveFocus();
		expect(results(host)).toEqual([{ type: 'draft_fill_result', id: 1, applied: false }]);
		expect(host.posted).not.toContainEqual(expect.objectContaining({ type: 'approval_response' }));
	});

	it('a repeated or older id is ignored, and a newer one is answered', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		act(() => fromHost({ type: 'fill_draft', id: 2, text: PROMPT }));
		await userEvent.clear(screen.getByLabelText('Message'));
		act(() => fromHost({ type: 'fill_draft', id: 2, text: 'again' }));
		act(() => fromHost({ type: 'fill_draft', id: 1, text: 'older' }));
		expect(screen.getByLabelText('Message')).toHaveValue('');
		act(() => fromHost({ type: 'fill_draft', id: 3, text: 'newer' }));
		expect(screen.getByLabelText('Message')).toHaveValue('newer');
		expect(results(host)).toEqual([
			{ type: 'draft_fill_result', id: 2, applied: true },
			{ type: 'draft_fill_result', id: 3, applied: true },
		]);
	});

	it('a fill that arrives before the first snapshot is applied once the box appears', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		expect(screen.getByLabelText('Message')).toHaveValue(PROMPT);
		expect(results(host)).toEqual([{ type: 'draft_fill_result', id: 1, applied: true }]);
	});

	it('the filled draft survives the page being reloaded', () => {
		const host = fakeHost();
		const { unmount } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		unmount();
		render(<App host={fakeHost(host.saved)} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		expect(screen.getByLabelText('Message')).toHaveValue(PROMPT);
	});

	it('a fill is never sent until the user sends it, edited', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		expect(host.posted).not.toContainEqual(expect.objectContaining({ type: 'send' }));
		await userEvent.type(screen.getByLabelText('Message'), ' Briefly.{Enter}');
		expect(host.posted).toContainEqual({ type: 'send', text: `${PROMPT} Briefly.` });
	});

	it('with only the sign-in shown there is no box, so the fill is answered as not applied', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', providers: [{ provider: 'mittr', keyPresent: false, signedIn: false }] }) }));
		act(() => fromHost({ type: 'fill_draft', id: 1, text: PROMPT }));
		expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
		expect(results(host)).toEqual([{ type: 'draft_fill_result', id: 1, applied: false }]);
	});

	it('a suggestion pressed after a host fill still fills, and is never reported to the host', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		act(() => fromHost({ type: 'fill_draft', id: 5, text: PROMPT }));
		await userEvent.clear(screen.getByLabelText('Message'));
		act(() => fromHost({ type: 'state', state: panelState({ suggestions: ['Run tests'] }) }));
		await userEvent.click(screen.getByRole('button', { name: 'Run tests' }));
		expect(screen.getByLabelText('Message')).toHaveValue('Run tests');
		expect(results(host)).toEqual([{ type: 'draft_fill_result', id: 5, applied: true }]);
	});

	it('pinned chips are shown as plain text with their lines and count, and remove themselves through the host', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ chips: pinned }) }));
		expect(screen.getByText('Pinned selection src/app.ts:10-20')).toBeInTheDocument();
		expect(screen.getByText('Problems (2) in src/app.ts:10-20')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Remove Problems (2) in src/app.ts:10-20' }));
		expect(host.posted.at(-1)).toEqual({ type: 'pinned_remove', kind: 'problems' });
		screen.getByRole('button', { name: 'Remove Pinned selection src/app.ts:10-20' }).focus();
		await userEvent.keyboard('{Enter}');
		expect(host.posted.at(-1)).toEqual({ type: 'pinned_remove', kind: 'selection' });
		expect(host.posted).not.toContainEqual(expect.objectContaining({ type: 'set_attachments' }));
	});

	it('a pinned path with markup is shown as text', () => {
		render(<App host={fakeHost()} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ chips: [{ ...pinned[0], path: '<img src=x onerror=alert(1)>.ts' }] }) }));
		expect(screen.getByText('Pinned selection <img src=x onerror=alert(1)>.ts:10-20')).toBeInTheDocument();
		expect(document.querySelector('img')).toBeNull();
	});
});
