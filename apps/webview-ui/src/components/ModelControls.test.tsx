import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ModelControls } from './ModelControls';

function setup(props: Partial<Parameters<typeof ModelControls>[0]> = {}) {
	const onChange = vi.fn();
	render(
		<ModelControls provider="anthropic" model="m1" recentModels={['m1', 'm0']} disabled={false} onChange={onChange} {...props} />
	);
	return { onChange };
}

describe('ModelControls', () => {
	it('shows the current provider and model', () => {
		setup();
		expect(screen.getByRole('button', { name: 'Provider' })).toHaveTextContent('Anthropic');
		expect(screen.getByLabelText('Model')).toHaveValue('m1');
	});

	it('posts the new model when the user commits it', async () => {
		const { onChange } = setup();
		const input = screen.getByLabelText('Model');
		await userEvent.clear(input);
		await userEvent.type(input, 'm2{Enter}');
		expect(onChange).toHaveBeenCalledWith('anthropic', 'm2');
	});

	it('does not post on every keystroke', async () => {
		const { onChange } = setup();
		await userEvent.type(screen.getByLabelText('Model'), 'xyz');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('posts the provider with the model typed so far', async () => {
		const { onChange } = setup();
		await userEvent.click(screen.getByRole('button', { name: 'Provider' }));
		await userEvent.click(screen.getByRole('option', { name: 'OpenAI-compatible' }));
		expect(onChange).toHaveBeenCalledWith('openai-compatible', 'm1');
	});

	it('offers recent models as suggestions', () => {
		setup();
		const values = Array.from(document.querySelectorAll('#recent-models option')).map((o) => o.getAttribute('value'));
		expect(values).toEqual(['m1', 'm0']);
	});

	it('is disabled while a reply runs', () => {
		setup({ disabled: true });
		expect(screen.getByRole('button', { name: 'Provider' })).toBeDisabled();
		expect(screen.getByLabelText('Model')).toBeDisabled();
	});
});
