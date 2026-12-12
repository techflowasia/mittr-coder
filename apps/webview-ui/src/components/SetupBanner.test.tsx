import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SetupBanner } from './SetupBanner';

describe('SetupBanner', () => {
	it('renders nothing without an issue', () => {
		const { container } = render(<SetupBanner issue={undefined} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('missing key offers a Set API key action for that provider', async () => {
		const onSetKey = vi.fn();
		render(<SetupBanner issue={{ kind: 'missing_key', provider: 'anthropic' }} onSetKey={onSetKey} onSignIn={vi.fn()} onOpenSettings={vi.fn()} />);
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
				onSignIn={vi.fn()}
				onOpenSettings={onOpenSettings}
			/>
		);
		expect(screen.getByText('mittrCoder.openaiCompatible.baseUrl')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Open settings' }));
		expect(onOpenSettings).toHaveBeenCalledOnce();
	});

	it('not signed in offers a Sign in action and no API key button', async () => {
		const onSignIn = vi.fn();
		const onSetKey = vi.fn();
		render(<SetupBanner issue={{ kind: 'not_signed_in' }} onSetKey={onSetKey} onSignIn={onSignIn} onOpenSettings={vi.fn()} />);
		expect(screen.getByText(/Sign in to use Mittr/)).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Set API key' })).toBeNull();
		await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
		expect(onSignIn).toHaveBeenCalledOnce();
		expect(onSetKey).not.toHaveBeenCalled();
	});

	it('missing model asks for a model name', () => {
		render(<SetupBanner issue={{ kind: 'missing_model' }} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} />);
		expect(screen.getByText(/model name/)).toBeInTheDocument();
	});
});

describe('SetupBanner without an editor', () => {
	it('says what to do in words and has no button', () => {
		const { container, rerender } = render(<SetupBanner issue={{ kind: 'missing_key', provider: 'anthropic' }} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/API key for anthropic is missing.*environment where mittr serve runs, then restart it/);
		expect(container.querySelector('button')).toBeNull();
		rerender(<SetupBanner issue={{ kind: 'missing_model' }} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/No model is set.*config file/);
		rerender(<SetupBanner issue={{ kind: 'missing_base_url', setting: 'openaiCompatible.baseUrl' }} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/openaiCompatible\.baseUrl.*config file/);
		expect(container.querySelector('button')).toBeNull();
	});

	it('says sign-in is for the editor only, with no button', () => {
		const { container } = render(<SetupBanner issue={{ kind: 'not_signed_in' }} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} editorSetup={false} />);
		expect(container.textContent).toMatch(/available in the editor only/);
		expect(container.querySelector('button')).toBeNull();
	});

	it('keeps the buttons when the host has an editor', () => {
		const { container } = render(<SetupBanner issue={{ kind: 'missing_key', provider: 'anthropic' }} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} />);
		expect(container.querySelector('button')).not.toBeNull();
	});
});

describe('SetupBanner icons', () => {
	it('draws every icon at 16x16 with the icon class', () => {
		for (const issue of [{ kind: 'missing_model' }, { kind: 'missing_base_url', setting: 'openaiCompatible.baseUrl' }, { kind: 'missing_key', provider: 'anthropic' }] as const) {
			const { container, unmount } = render(<SetupBanner issue={issue} onSetKey={vi.fn()} onSignIn={vi.fn()} onOpenSettings={vi.fn()} />);
			const svg = container.querySelector('button svg');
			expect(svg).not.toBeNull();
			expect(svg?.getAttribute('width')).toBe('16');
			expect(svg?.getAttribute('height')).toBe('16');
			expect(svg?.getAttribute('viewBox')).toBe('0 0 16 16');
			expect(svg?.classList.contains('icon')).toBe(true);
			unmount();
		}
	});
});
