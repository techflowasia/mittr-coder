import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SetupBanner } from './SetupBanner';

describe('SetupBanner', () => {
	it('renders nothing without an issue', () => {
		const { container } = render(<SetupBanner issue={undefined} onSetKey={vi.fn()} onOpenSettings={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('missing key offers a Set API key action for that provider', async () => {
		const onSetKey = vi.fn();
		render(<SetupBanner issue={{ kind: 'missing_key', provider: 'anthropic' }} onSetKey={onSetKey} onOpenSettings={vi.fn()} />);
		expect(screen.getByText(/API key is needed/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Set API key' }));
		expect(onSetKey).toHaveBeenCalledWith('anthropic');
	});

	it('missing base URL names the setting and offers to open settings', async () => {
		const onOpenSettings = vi.fn();
		render(
			<SetupBanner
				issue={{ kind: 'missing_base_url', setting: 'mittrCoder.openaiCompatible.baseUrl' }}
				onSetKey={vi.fn()}
				onOpenSettings={onOpenSettings}
			/>
		);
		expect(screen.getByText('mittrCoder.openaiCompatible.baseUrl')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Open settings' }));
		expect(onOpenSettings).toHaveBeenCalledOnce();
	});

	it('missing model asks for a model name', () => {
		render(<SetupBanner issue={{ kind: 'missing_model' }} onSetKey={vi.fn()} onOpenSettings={vi.fn()} />);
		expect(screen.getByText(/model name/)).toBeInTheDocument();
	});
});

describe('SetupBanner without an editor', () => {
	it('says what to do in words and has no button', () => {
		const { container, rerender } = render(<SetupBanner issue={{ kind: 'missing_key', provider: 'anthropic' }} onSetKey={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/API key for anthropic is missing.*environment where mittr serve runs, then restart it/);
		expect(container.querySelector('button')).toBeNull();
		rerender(<SetupBanner issue={{ kind: 'missing_model' }} onSetKey={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/No model is set.*config file/);
		rerender(<SetupBanner issue={{ kind: 'missing_base_url', setting: 'openaiCompatible.baseUrl' }} onSetKey={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/openaiCompatible\.baseUrl.*config file/);
		expect(container.querySelector('button')).toBeNull();
	});

	it('keeps the buttons when the host has an editor', () => {
		const { container } = render(<SetupBanner issue={{ kind: 'missing_key', provider: 'anthropic' }} onSetKey={vi.fn()} onOpenSettings={vi.fn()} />);
		expect(container.querySelector('button')).not.toBeNull();
	});
});
