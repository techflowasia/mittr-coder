import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ModelControls } from './ModelControls';

const MODELS = [
	{ alias: 'mittr-fast', label: 'MITTR Fast', description: 'Fast responses' },
	{ alias: 'claude-sonnet', label: 'Claude Sonnet' },
];

function setup(props: Partial<Parameters<typeof ModelControls>[0]> = {}) {
	const onChange = vi.fn();
	render(<ModelControls provider="mittr" model="" recentModels={['m1']} disabled={false} mittrModels={MODELS} onChange={onChange} {...props} />);
	return { onChange };
}

const openModel = async () => {
	await userEvent.click(screen.getByRole('button', { name: 'Model' }));
};
const optionTexts = () => within(screen.getByRole('listbox', { name: 'Model' })).getAllByRole('option').map((o) => o.textContent);

describe('ModelControls for Mittr', () => {
	it('is a list of labels, not a text box', async () => {
		setup();
		const model = screen.getByRole('button', { name: 'Model' });
		expect(model).toHaveAttribute('aria-haspopup', 'listbox');
		await openModel();
		expect(optionTexts()).toEqual(['Choose a model', 'MITTR Fast — Fast responses', 'Claude Sonnet']);
		expect(document.querySelector('#recent-models')).toBeNull();
	});

	it('shows the label of the chosen model', async () => {
		setup({ model: 'claude-sonnet' });
		expect(screen.getByRole('button', { name: 'Model' })).toHaveTextContent('Claude Sonnet');
		await openModel();
		expect(screen.getByRole('option', { name: 'Claude Sonnet' })).toHaveAttribute('aria-selected', 'true');
	});

	it('sends the alias, not the label', async () => {
		const { onChange } = setup();
		await openModel();
		await userEvent.click(screen.getByRole('option', { name: 'MITTR Fast — Fast responses' }));
		expect(onChange).toHaveBeenCalledWith('mittr', 'mittr-fast');
	});

	it('can be reached with Tab and opens an accessible listbox', async () => {
		setup({ model: 'mittr-fast' });
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Provider' })).toHaveFocus();
		await userEvent.tab();
		const model = screen.getByRole('button', { name: 'Model' });
		expect(model).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		expect(screen.getByRole('listbox', { name: 'Model' })).toBeInTheDocument();
	});

	it('says so when there are no models, and cannot be opened', () => {
		setup({ mittrModels: [] });
		expect(screen.getByRole('button', { name: 'Model' })).toHaveTextContent('No models available');
		expect(screen.getByRole('button', { name: 'Model' })).toBeDisabled();
	});

	it('still shows a model the list no longer has, marked, so the chat never shows another one', async () => {
		setup({ model: 'retired' });
		expect(screen.getByRole('button', { name: 'Model' })).toHaveTextContent('retired (not available)');
		await openModel();
		expect(optionTexts()).toContain('retired (not available)');
	});

	it('keeps an explicitly selected model visible when a later catalog withdraws it', async () => {
		const onChange = vi.fn();
		const props = { provider: 'mittr' as const, model: 'mittr-fast', recentModels: [], disabled: false, onChange };
		const view = render(<ModelControls {...props} mittrModels={MODELS} />);
		view.rerender(<ModelControls {...props} mittrModels={[MODELS[1]]} />);
		expect(screen.getByRole('button', { name: 'Model' })).toHaveTextContent('mittr-fast (not available)');
		await openModel();
		expect(optionTexts()).toContain('mittr-fast (not available)');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('shows label text as text, never as markup', async () => {
		setup({ mittrModels: [{ alias: 'x', label: '<img src=x onerror=alert(1)>' }] });
		expect(document.querySelector('img')).toBeNull();
		await openModel();
		expect(screen.getByRole('option', { name: '<img src=x onerror=alert(1)>' })).toBeInTheDocument();
	});

	it('is disabled while a reply runs', () => {
		setup({ disabled: true });
		expect(screen.getByRole('button', { name: 'Provider' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Model' })).toBeDisabled();
	});

	it('is a text box with recent models for the other providers, even when a list is known', () => {
		setup({ provider: 'anthropic', model: 'm1' });
		expect(screen.getByLabelText('Model').tagName).toBe('INPUT');
		const values = Array.from(document.querySelectorAll('#recent-models option')).map((o) => o.getAttribute('value'));
		expect(values).toEqual(['m1']);
	});

	it('is a text box for Mittr when the host has no list (a terminal or the browser page)', () => {
		setup({ mittrModels: undefined });
		expect(screen.getByLabelText('Model').tagName).toBe('INPUT');
	});

	it('does not carry a typed model to Mittr, or an alias to another provider', async () => {
		const { onChange } = setup({ provider: 'anthropic', model: 'typed-name' });
		await userEvent.click(screen.getByRole('button', { name: 'Provider' }));
		await userEvent.click(screen.getByRole('option', { name: 'Mittr' }));
		expect(onChange).toHaveBeenLastCalledWith('mittr', '');
	});

	it('does not carry an alias to another provider', async () => {
		const { onChange } = setup({ model: 'mittr-fast' });
		await userEvent.click(screen.getByRole('button', { name: 'Provider' }));
		await userEvent.click(screen.getByRole('option', { name: 'Anthropic' }));
		expect(onChange).toHaveBeenLastCalledWith('anthropic', '');
	});

	it('keeps a typed name that happens to be one of the account models when switching to Mittr', async () => {
		const { onChange } = setup({ provider: 'anthropic', model: 'mittr-fast' });
		await userEvent.click(screen.getByRole('button', { name: 'Provider' }));
		await userEvent.click(screen.getByRole('option', { name: 'Mittr' }));
		expect(onChange).toHaveBeenLastCalledWith('mittr', 'mittr-fast');
	});

	it('still carries the typed model between the two key providers', async () => {
		const { onChange } = setup({ provider: 'anthropic', model: 'm1' });
		await userEvent.click(screen.getByRole('button', { name: 'Provider' }));
		await userEvent.click(screen.getByRole('option', { name: 'OpenAI-compatible' }));
		expect(onChange).toHaveBeenLastCalledWith('openai-compatible', 'm1');
	});
});
