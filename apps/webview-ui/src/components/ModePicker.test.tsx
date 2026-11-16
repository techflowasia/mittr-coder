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
	it('shows the current mode with an accessible name, and offers the three modes', () => {
		setup({ mode: 'architect' });
		const select = screen.getByLabelText('Mode');
		expect(select).toHaveValue('architect');
		expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Code', 'Architect', 'Debug']);
	});

	it('says what the current mode can do, and the select points at that text', () => {
		setup({ mode: 'architect' });
		const hint = screen.getByText(/Can only read and plan/);
		expect(screen.getByLabelText('Mode')).toHaveAttribute('aria-describedby', hint.id);
	});

	it('posts the chosen mode', async () => {
		const { onChange } = setup();
		await userEvent.selectOptions(screen.getByLabelText('Mode'), 'debug');
		expect(onChange).toHaveBeenCalledWith('debug');
	});

	it('is disabled while a reply runs', () => {
		setup({ disabled: true });
		expect(screen.getByLabelText('Mode')).toBeDisabled();
	});
});
