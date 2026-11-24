import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TopDropdown } from './TopDropdown';

const OPTIONS = [
	{ value: 'first', label: 'First' },
	{ value: 'second', label: 'Second' },
	{ value: 'third', label: 'Third' },
];

function setup() {
	const onChange = vi.fn();
	render(
		<div className="composer-box">
			<TopDropdown label="Test selector" value="first" options={OPTIONS} onChange={onChange} />
		</div>,
	);
	return { onChange };
}

describe('TopDropdown', () => {
	it('navigates options with arrow keys and chooses the active option with Enter', async () => {
		const user = userEvent.setup();
		const { onChange } = setup();
		const trigger = screen.getByRole('button', { name: 'Test selector' });

		trigger.focus();
		await user.keyboard('{ArrowDown}');
		expect(screen.getByRole('option', { name: 'Second' })).toHaveClass('active');
		await user.keyboard('{ArrowUp}');
		expect(screen.getByRole('option', { name: 'First' })).toHaveClass('active');
		await user.keyboard('{ArrowUp}');
		expect(screen.getByRole('option', { name: 'Third' })).toHaveClass('active');
		await user.keyboard('{Enter}');
		expect(onChange).toHaveBeenCalledWith('third');
		expect(trigger).toHaveFocus();
	});

	it('opens with Space and chooses the active option with Space', async () => {
		const user = userEvent.setup();
		const { onChange } = setup();
		const trigger = screen.getByRole('button', { name: 'Test selector' });

		trigger.focus();
		await user.keyboard(' ');
		expect(screen.getByRole('listbox', { name: 'Test selector' })).toBeInTheDocument();
		await user.keyboard('{ArrowDown}');
		await user.keyboard(' ');
		expect(onChange).toHaveBeenCalledWith('second');
	});

	it('closes with Escape', async () => {
		const user = userEvent.setup();
		setup();
		const trigger = screen.getByRole('button', { name: 'Test selector' });
		await user.click(trigger);
		await user.keyboard('{Escape}');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
	});

	it('positions the popup above the composer at the composer width', async () => {
		const original = HTMLElement.prototype.getBoundingClientRect;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			if (this.classList.contains('composer-box')) {
				return { x: 24, y: 400, top: 400, left: 24, right: 424, bottom: 500, width: 400, height: 100, toJSON: () => ({}) };
			}
			return original.call(this);
		});
		try {
			const user = userEvent.setup();
			setup();
			await user.click(screen.getByRole('button', { name: 'Test selector' }));
			const popup = screen.getByRole('listbox', { name: 'Test selector' });
			expect(popup).toHaveStyle({ position: 'fixed', left: '24px', width: '400px', minWidth: '400px', maxWidth: '400px', bottom: `${window.innerHeight - 400 + 6}px` });
		} finally {
			vi.restoreAllMocks();
		}
	});
});
