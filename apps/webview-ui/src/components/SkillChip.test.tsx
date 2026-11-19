import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SkillChip } from './SkillChip';

describe('SkillChip', () => {
	it('shows nothing when no skill is chosen', () => {
		const { container } = render(<SkillChip skill={undefined} onRemove={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows the chosen skill by its name, in a group with an accessible name', () => {
		render(<SkillChip skill={{ name: 'openspec-propose' }} onRemove={vi.fn()} />);
		const group = screen.getByRole('group', { name: 'Chosen skill' });
		expect(group).toHaveTextContent('/openspec-propose');
	});

	it('has a remove button with an accessible name that calls back once', async () => {
		const remove = vi.fn();
		render(<SkillChip skill={{ name: 'openspec-propose' }} onRemove={remove} />);
		await userEvent.click(screen.getByRole('button', { name: 'Remove skill openspec-propose' }));
		expect(remove).toHaveBeenCalledTimes(1);
	});

	it('can be removed with the keyboard', async () => {
		const remove = vi.fn();
		render(<SkillChip skill={{ name: 'alpha' }} onRemove={remove} />);
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Remove skill alpha' })).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		expect(remove).toHaveBeenCalledTimes(1);
	});

	it('says when the text of the skill was cut', () => {
		render(<SkillChip skill={{ name: 'huge', truncated: true }} onRemove={vi.fn()} />);
		expect(screen.getByRole('group', { name: 'Chosen skill' })).toHaveTextContent('/huge (truncated)');
	});

	it('shows a name as plain text', () => {
		render(<SkillChip skill={{ name: '<b>x</b>' }} onRemove={vi.fn()} />);
		expect(document.querySelector('b')).toBeNull();
	});
});
