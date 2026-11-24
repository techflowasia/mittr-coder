import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ModePicker } from './ModePicker';

function setup(props: Partial<Parameters<typeof ModePicker>[0]> = {}) {
	const onChange = vi.fn();
	render(<ModePicker mode="code" disabled={false} onChange={onChange} {...props} />);
	return { onChange };
}

describe('ModePicker', () => {
	it('shows the current mode with an accessible name and exposes options when opened', async () => {
		setup({ mode: 'architect' });
		const trigger = screen.getByRole('button', { name: 'Mode' });
		expect(trigger).toHaveTextContent('Architect');
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await userEvent.click(trigger);
		expect(trigger).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Code', 'Architect', 'Debug']);
	});

	it('closes the list when clicking outside the dropdown', async () => {
		const user = userEvent.setup();
		setup();
		const trigger = screen.getByRole('button', { name: 'Mode' });
		await user.click(trigger);
		expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await user.pointer({ keys: '[MouseLeft]', target: document.body });
		expect(trigger).toHaveAttribute('aria-expanded', 'false');


	});

	it('shows only concise labels without inline mode descriptions', () => {
		setup();
		expect(screen.getByLabelText('Mode')).toBeInTheDocument();
		expect(screen.queryByText(/Can read, edit files|Can only read and plan|No edits, no commands/)).toBeNull();
	});

	it('posts the chosen mode', async () => {
		const { onChange } = setup();
		await userEvent.click(screen.getByRole('button', { name: 'Mode' }));
		await userEvent.click(screen.getByRole('option', { name: 'Debug' }));
		expect(onChange).toHaveBeenCalledWith('debug');
	});

	it('is disabled while a reply runs', () => {
		setup({ disabled: true });
		expect(screen.getByRole('button', { name: 'Mode' })).toBeDisabled();
	});
});
