import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Composer, skillToken, type MentionResults, type SkillResults } from './Composer';

const SKILLS = [
	{ name: 'openspec-propose', description: 'Propose a change' },
	{ name: 'openspec-verify-change', description: 'Verify a change before archiving' },
];

function setup(options: { waiting?: boolean; withSkills?: boolean } = {}) {
	const { waiting = false, withSkills = true } = options;
	const skillSearch = vi.fn();
	const skillChoose = vi.fn();
	const mentionSearch = vi.fn();
	const mentionChoose = vi.fn();
	const send = vi.fn();
	const ui = (skillResults?: SkillResults, mentionResults?: MentionResults) => (
		<Composer
			running={false}
			waiting={waiting}
			initialDraft=""
			onDraft={vi.fn()}
			onSend={send}
			onStop={vi.fn()}
			onMentionSearch={mentionSearch}
			onMentionChoose={mentionChoose}
			mentionResults={mentionResults}
			{...(withSkills ? { onSkillSearch: skillSearch, onSkillChoose: skillChoose } : {})}
			skillResults={skillResults}
		/>
	);
	const view = render(ui());
	const box = () => screen.getByLabelText('Message') as HTMLTextAreaElement;
	/** Answers the latest skill search the way the host would. */
	const answer = async (skills = SKILLS, reason?: string, id?: number) => {
		await waitFor(() => expect(skillSearch).toHaveBeenCalled());
		const latest = skillSearch.mock.calls.at(-1)?.[0] as number;
		view.rerender(ui({ id: id ?? latest, skills, ...(reason ? { reason } : {}) }));
	};
	return { skillSearch, skillChoose, mentionSearch, mentionChoose, send, box, answer, rerender: view.rerender, ui };
}

describe('skillToken', () => {
	it('finds the /word that is the whole text up to the caret', () => {
		expect(skillToken('/', 1)).toEqual({ start: 0, query: '' });
		expect(skillToken('/ver', 4)).toEqual({ start: 0, query: 'ver' });
		expect(skillToken('/openspec-verify-change', 23)).toEqual({ start: 0, query: 'openspec-verify-change' });
	});

	it('finds nothing for text that does not start with /, a path, text after a space, or a slash in the middle', () => {
		expect(skillToken('look at /ver', 12)).toBeUndefined();
		expect(skillToken('see /etc/hosts', 14)).toBeUndefined();
		expect(skillToken('/etc/hosts', 10)).toBeUndefined();
		expect(skillToken('/ver then more', 14)).toBeUndefined();
		expect(skillToken(' /ver', 5)).toBeUndefined();
		expect(skillToken('src/app.ts', 10)).toBeUndefined();
		expect(skillToken('https://example.com', 19)).toBeUndefined();
		expect(skillToken('hello\n/ver', 10)).toBeUndefined();
		expect(skillToken('', 0)).toBeUndefined();
	});

	it('looks only at the text before the caret', () => {
		expect(skillToken('/ver and more', 4)).toEqual({ start: 0, query: 'ver' });
	});
});

describe('Composer: the / picker', () => {
	it('opens when / is the first character and asks the host once, after a short pause, for what was typed', async () => {
		const { skillSearch, box } = setup();
		await userEvent.type(box(), '/ver');
		await waitFor(() => expect(skillSearch).toHaveBeenCalled());
		expect(skillSearch).toHaveBeenCalledTimes(1);
		expect(skillSearch.mock.calls[0]).toEqual([1, 'ver']);
	});

	it('shows each match with its name and description in a listbox named Skills, with the combobox roles', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '/');
		await answer();
		expect(screen.getByRole('listbox', { name: 'Skills' })).toBeInTheDocument();
		const options = screen.getAllByRole('option');
		expect(options).toHaveLength(2);
		expect(options[0]).toHaveTextContent('openspec-propose');
		expect(options[0]).toHaveTextContent('Propose a change');
		expect(options[0]).toHaveAccessibleName('openspec-propose: Propose a change');
		expect(options[0]).toHaveAttribute('aria-selected', 'true');
		const combobox = screen.getByRole('combobox', { name: 'Message' });
		expect(combobox).toHaveAttribute('aria-expanded', 'true');
		expect(combobox).toHaveAttribute('aria-controls', 'skill-list');
		expect(combobox).toHaveAttribute('aria-activedescendant', options[0].id);
	});

	it('shows what the host answered for what was typed: narrowing is the host\'s answer', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '/ver');
		await answer([SKILLS[1]]);
		expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['openspec-verify-changeVerify a change before archiving']);
	});

	it('the arrow keys move the highlight and wrap around', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '/');
		await answer();
		await userEvent.keyboard('{ArrowDown}');
		expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
		await userEvent.keyboard('{ArrowDown}');
		expect(screen.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true');
		await userEvent.keyboard('{ArrowUp}');
		expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
	});

	it('arrow down then Enter chooses the second match, inserts "/name " into the message, posts the choice once, closes the picker, and does not send', async () => {
		const { box, answer, skillChoose, send } = setup();
		await userEvent.type(box(), '/');
		await answer();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(box().value).toBe('/openspec-verify-change ');
		expect(skillChoose).toHaveBeenCalledTimes(1);
		expect(skillChoose).toHaveBeenCalledWith('openspec-verify-change');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(send).not.toHaveBeenCalled();
	});

	it('Tab chooses the highlighted match too', async () => {
		const { box, answer, skillChoose } = setup();
		await userEvent.type(box(), '/');
		await answer();
		await userEvent.tab();
		expect(skillChoose).toHaveBeenCalledWith('openspec-propose');
		expect(box().value).toBe('/openspec-propose ');
	});

	it('a click on a match chooses it', async () => {
		const { box, answer, skillChoose } = setup();
		await userEvent.type(box(), '/');
		await answer();
		await userEvent.click(screen.getByRole('option', { name: /openspec-verify-change/ }));
		expect(skillChoose).toHaveBeenCalledWith('openspec-verify-change');
		expect(box().value).toBe('/openspec-verify-change ');
	});

	it('typing continues after the inserted name', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '/');
		await answer();
		await userEvent.keyboard('{Enter}');
		await userEvent.keyboard('add dark mode');
		expect(box().value).toBe('/openspec-propose add dark mode');
	});

	it('Escape closes the picker and keeps what was typed, and it stays closed while the same text goes on', async () => {
		const { box, answer, skillSearch } = setup();
		await userEvent.type(box(), '/ve');
		await answer();
		await userEvent.keyboard('{Escape}');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(box().value).toBe('/ve');
		const calls = skillSearch.mock.calls.length;
		await userEvent.keyboard('r');
		await new Promise((r) => setTimeout(r, 150));
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(skillSearch.mock.calls.length).toBe(calls);
		expect(box().value).toBe('/ver');
	});

	it('says that no skill matches, and Enter then does nothing at all: it does not send either', async () => {
		const { box, answer, send, skillChoose } = setup();
		await userEvent.type(box(), '/zzz');
		await answer([]);
		expect(screen.getByText('No skill matches.')).toBeInTheDocument();
		await userEvent.keyboard('{Enter}');
		expect(send).not.toHaveBeenCalled();
		expect(skillChoose).not.toHaveBeenCalled();
		expect(box().value).toBe('/zzz');
	});

	it('says the reason the host gave when skills are off, for example an untrusted workspace', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '/');
		await answer([], 'Skills need a trusted workspace.');
		expect(screen.getByText('Skills need a trusted workspace.')).toBeInTheDocument();
		expect(screen.queryAllByRole('option')).toHaveLength(0);
	});

	it('shows that it is looking until the host answers, and ignores an answer to an older search', async () => {
		const { box, skillSearch, rerender, ui } = setup();
		await userEvent.type(box(), '/a');
		await waitFor(() => expect(skillSearch).toHaveBeenCalled());
		expect(screen.getByText('Looking for skills…')).toBeInTheDocument();
		rerender(ui({ id: 999, skills: [{ name: 'not-asked-for', description: 'x' }] }));
		expect(screen.queryByText('not-asked-for')).not.toBeInTheDocument();
		expect(screen.getByText('Looking for skills…')).toBeInTheDocument();
	});

	it('a path, a URL, or a slash in the middle opens nothing and asks nothing', async () => {
		const { box, skillSearch } = setup();
		await userEvent.type(box(), 'look at src/app.ts and see /etc/hosts or https://example.com');
		await new Promise((r) => setTimeout(r, 200));
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(skillSearch).not.toHaveBeenCalled();
	});

	it('a message that starts with a path such as /etc/hosts closes the picker at the second slash', async () => {
		const { box, skillSearch } = setup();
		await userEvent.type(box(), '/etc/hosts');
		await new Promise((r) => setTimeout(r, 200));
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(box().value).toBe('/etc/hosts');
		expect(skillSearch.mock.calls.every((c) => !String(c[1]).includes('/'))).toBe(true);
	});

	it('typed by hand but never chosen: Enter sends the text and nothing is chosen', async () => {
		const { box, send, skillChoose } = setup();
		await userEvent.type(box(), '/openspec-propose ');
		await userEvent.keyboard('{Enter}');
		expect(skillChoose).not.toHaveBeenCalled();
		expect(send).toHaveBeenCalledWith('/openspec-propose ');
	});

	it('Enter sends when the picker is closed, as before', async () => {
		const { box, send } = setup();
		await userEvent.type(box(), 'plain message{Enter}');
		expect(send).toHaveBeenCalledWith('plain message');
	});

	it('Enter and Tab are left alone while an input method is composing', async () => {
		const { box, answer, skillChoose, send } = setup();
		await userEvent.type(box(), '/');
		await answer();
		fireEvent.keyDown(box(), { key: 'Enter', isComposing: true });
		fireEvent.keyDown(box(), { key: 'Tab', isComposing: true });
		expect(skillChoose).not.toHaveBeenCalled();
		expect(send).not.toHaveBeenCalled();
	});

	it('no picker opens in a box that is turned off', async () => {
		const { box, skillSearch } = setup({ waiting: true });
		expect(box()).toBeDisabled();
		await new Promise((r) => setTimeout(r, 150));
		expect(skillSearch).not.toHaveBeenCalled();
	});

	it('without a host that offers skills, / is just text and the hint does not mention it', async () => {
		const { box, send, skillSearch } = setup({ withSkills: false });
		expect(box().placeholder).not.toMatch(/skill/);
		await userEvent.type(box(), '/ver{Enter}');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
		expect(skillSearch).not.toHaveBeenCalled();
		expect(send).toHaveBeenCalledWith('/ver');
	});

	it('the hint names the / picker when the host offers skills', () => {
		const { box } = setup();
		expect(box().placeholder).toMatch(/\/ for a skill/);
	});

	it('the @ picker still works beside it and uses its own list and label', async () => {
		const { box, mentionSearch, rerender, ui } = setup();
		await userEvent.type(box(), 'look at @ma');
		await waitFor(() => expect(mentionSearch).toHaveBeenCalled());
		rerender(ui(undefined, { id: mentionSearch.mock.calls.at(-1)?.[0] as number, paths: ['src/app.ts'], incomplete: false }));
		expect(screen.getByRole('listbox', { name: 'Files' })).toBeInTheDocument();
		expect(screen.getByRole('combobox')).toHaveAttribute('aria-controls', 'mention-list');
	});

	it('a skill description full of markup is shown as plain text', async () => {
		const { box, answer } = setup();
		await userEvent.type(box(), '/');
		await answer([{ name: 'odd', description: '<img src=x onerror=alert(1)> **bold**' }]);
		expect(screen.getByRole('option')).toHaveTextContent('<img src=x onerror=alert(1)> **bold**');
		expect(document.querySelector('img')).toBeNull();
	});
});
