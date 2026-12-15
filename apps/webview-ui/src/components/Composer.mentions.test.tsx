import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Composer, mentionToken, type MentionResults } from './Composer';

const PATHS = ['src/util/math.ts', 'src/app.ts', 'docs/readme.md'];

function setup(waiting = false) {
	const search = vi.fn();
	const choose = vi.fn();
	const send = vi.fn();
	const ui = (results?: MentionResults) => (
		<Composer running={false} waiting={waiting} initialDraft="" onDraft={vi.fn()} onSend={send} onStop={vi.fn()} onMentionSearch={search} onMentionChoose={choose} mentionResults={results} />
	);
	const view = render(ui());
	const box = () => screen.getByLabelText('Message') as HTMLTextAreaElement;
	/** Answers the latest search the way the host would. */
	const answer = async (paths: string[] = PATHS, incomplete = false, id?: number) => {
		await waitFor(() => expect(search).toHaveBeenCalled());
		const latest = search.mock.calls.at(-1)?.[0] as number;
		view.rerender(ui({ id: id ?? latest, paths, incomplete }));
	};
	return { search, choose, send, box, answer, rerender: view.rerender, ui };
}

describe('mentionToken', () => {
	it('finds the @word the caret ends, when it starts the text or follows white space', () => {
		expect(mentionToken('@ma', 3)).toEqual({ start: 0, query: 'ma' });
		expect(mentionToken('look at @src/ap', 15)).toEqual({ start: 8, query: 'src/ap' });
		expect(mentionToken('first line\n@x', 13)).toEqual({ start: 11, query: 'x' });
		expect(mentionToken('hi @', 4)).toEqual({ start: 3, query: '' });
	});

	it('finds nothing inside a word, after a space, or when the caret is elsewhere', () => {
		expect(mentionToken('me@example.com', 14)).toBeUndefined();
		expect(mentionToken('@ma ', 4)).toBeUndefined();
		expect(mentionToken('no at sign', 5)).toBeUndefined();
		expect(mentionToken('@ma then more', 3)).toEqual({ start: 0, query: 'ma' });
		expect(mentionToken('@@x', 3)).toBeUndefined();
	});
});

describe('Composer: the @ picker', () => {
	it('opens when @ is typed, asks the host after a short pause for what was typed, and only for the latest text', () => {
		vi.useFakeTimers();
		try {
			const { search, box } = setup();
			fireEvent.change(box(), { target: { value: '@' } });
			fireEvent.change(box(), { target: { value: '@m' } });
			vi.advanceTimersByTime(60);
			fireEvent.change(box(), { target: { value: '@ma' } });
			// The original 80 ms deadline has passed, but the new one has not.
			vi.advanceTimersByTime(40);
			expect(search).not.toHaveBeenCalled();
			vi.advanceTimersByTime(40);
			expect(search).toHaveBeenCalledTimes(1);
			expect(search.mock.calls[0]).toEqual([1, 'ma']);
		} finally {
			vi.useRealTimers();
		}
	});

	it('shows the matches in a listbox, with the combobox roles and the first option active', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '@ma');
		await answer();
		expect(screen.getByRole('listbox', { name: 'Files' })).toBeInTheDocument();
		const options = screen.getAllByRole('option');
		expect(options.map((o) => o.textContent)).toEqual(PATHS);
		expect(options[0]).toHaveAttribute('aria-selected', 'true');
		const combobox = screen.getByRole('combobox', { name: 'Message' });
		expect(combobox).toHaveAttribute('aria-expanded', 'true');
		expect(combobox).toHaveAttribute('aria-activedescendant', options[0].id);
		expect(combobox).toHaveAttribute('aria-controls', 'mention-list');
	});

	it('the arrow keys move the highlight and wrap around', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '@');
		await answer();
		await userEvent.keyboard('{ArrowDown}');
		expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
		await userEvent.keyboard('{ArrowUp}{ArrowUp}');
		expect(screen.getAllByRole('option')[2]).toHaveAttribute('aria-selected', 'true');
		await userEvent.keyboard('{ArrowDown}');
		expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
	});

	it('Enter chooses the highlighted file, inserts "@path " into the message, posts the choice once, closes the picker, and does not send', async () => {
		const { box, answer, choose, send } = setup();
		await userEvent.type(box(), 'look at @ma');
		await answer();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(box().value).toBe('look at @src/app.ts ');
		expect(choose).toHaveBeenCalledTimes(1);
		expect(choose).toHaveBeenCalledWith('src/app.ts');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(send).not.toHaveBeenCalled();
	});

	it('Tab chooses the highlighted file too', async () => {
		const { box, answer, choose } = setup();
		await userEvent.type(box(), '@');
		await answer();
		await userEvent.tab();
		expect(choose).toHaveBeenCalledWith('src/util/math.ts');
		expect(box().value).toBe('@src/util/math.ts ');
	});

	it('a click on a match chooses it', async () => {
		const { box, answer, choose } = setup();
		await userEvent.type(box(), '@do');
		await answer();
		await userEvent.click(screen.getByRole('option', { name: 'docs/readme.md' }));
		expect(choose).toHaveBeenCalledWith('docs/readme.md');
		expect(box().value).toBe('@docs/readme.md ');
	});

	it('typing continues after the inserted path', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '@ma');
		await answer();
		await userEvent.keyboard('{Enter}');
		await userEvent.keyboard('what is this?');
		expect(box().value).toBe('@src/util/math.ts what is this?');
	});

	it('Escape closes the picker and keeps what was typed, and it stays closed until another @ is typed', async () => {
		const { box, answer, search } = setup();
		await userEvent.type(box(), '@ma');
		await answer();
		await userEvent.keyboard('{Escape}');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(box().value).toBe('@ma');
		const calls = search.mock.calls.length;
		await userEvent.keyboard('t');
		await new Promise((r) => setTimeout(r, 150));
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(search.mock.calls.length).toBe(calls);
		await userEvent.type(box(), ' and @a');
		await waitFor(() => expect(search.mock.calls.length).toBeGreaterThan(calls));
		expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
	});

	it('says when nothing matches, and Enter then does nothing at all: it does not send either', async () => {
		const { box, answer, send, choose } = setup();
		await userEvent.type(box(), '@zzz');
		await answer([]);
		expect(screen.getByText('No file matches.')).toBeInTheDocument();
		await userEvent.keyboard('{Enter}');
		expect(send).not.toHaveBeenCalled();
		expect(choose).not.toHaveBeenCalled();
		expect(box().value).toBe('@zzz');
	});

	it('says that the list may be incomplete when the host says so', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '@a');
		await answer(PATHS, true);
		expect(screen.getByText(/The list may be incomplete/)).toBeInTheDocument();
	});

	it('an email address or a decorator in the middle of a word opens nothing and asks nothing', async () => {
		const { box, search } = setup();
		await userEvent.type(box(), 'write to me@example.com or use@Component');
		await new Promise((r) => setTimeout(r, 200));
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(search).not.toHaveBeenCalled();
	});

	it('an @ at the start of a new line opens the picker', async () => {
		const { box, search } = setup();
		await userEvent.type(box(), 'hello{Shift>}{Enter}{/Shift}@ap');
		await waitFor(() => expect(search.mock.calls.at(-1)?.[1]).toBe('ap'));
	});

	it('Enter sends when the picker is closed, as before', async () => {
		const { box, send } = setup();
		await userEvent.type(box(), 'plain message{Enter}');
		expect(send).toHaveBeenCalledWith('plain message');
	});

	it('Enter with the picker open never sends the message', async () => {
		const { box, answer, send } = setup();
		await userEvent.type(box(), 'hi @ma');
		await answer();
		await userEvent.keyboard('{Enter}');
		expect(send).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(send).toHaveBeenCalledTimes(1);
		expect(send).toHaveBeenCalledWith('hi @src/util/math.ts ');
	});

	it('an answer to an older search is ignored: only the latest search\'s answer is shown', async () => {
		const { box, search, rerender, ui } = setup();
		await userEvent.type(box(), '@a');
		await waitFor(() => expect(search).toHaveBeenCalled());
		rerender(ui({ id: 999, paths: ['not-asked-for.ts'], incomplete: false }));
		expect(screen.queryByText('not-asked-for.ts')).not.toBeInTheDocument();
		expect(screen.getByText('Looking for files…')).toBeInTheDocument();
	});

	it('Enter and Tab are left alone while an input method is composing', async () => {
		const { box, answer, choose, send } = setup();
		await userEvent.type(box(), '@ma');
		await answer();
		fireEvent.keyDown(box(), { key: 'Enter', isComposing: true });
		fireEvent.keyDown(box(), { key: 'Tab', isComposing: true });
		expect(choose).not.toHaveBeenCalled();
		expect(send).not.toHaveBeenCalled();
	});

	it('no picker opens in a box that is turned off', async () => {
		const { box, search } = setup(true);
		expect(box()).toBeDisabled();
		await new Promise((r) => setTimeout(r, 150));
		expect(search).not.toHaveBeenCalled();
	});

	it('without a host that can search, @ is just text', async () => {
		const send = vi.fn();
		render(<Composer running={false} initialDraft="" onDraft={vi.fn()} onSend={send} onStop={vi.fn()} />);
		await userEvent.type(screen.getByLabelText('Message'), '@ma{Enter}');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(send).toHaveBeenCalledWith('@ma');
	});
});
