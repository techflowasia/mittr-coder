import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { fakeHost, fromHost, panelState } from './fixtures';

describe('App', () => {
	it('announces ready, then renders a streamed conversation from host messages', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		expect(host.posted).toEqual([{ type: 'ready' }]);

		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({
					running: true,
					transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Hi' } }],
				}),
			})
		);
		act(() => fromHost({ type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'Hel' } }));
		expect(screen.getByText('Hel')).toBeInTheDocument();
		act(() => fromHost({ type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'lo' } }));
		expect(screen.getByText('Hello')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
	});

	it('shows an error from the provider and lets the user send again', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() =>
			fromHost({ type: 'snapshot', state: panelState({ running: true, transcript: [] }) })
		);
		act(() => fromHost({ type: 'event', event: { type: 'error', message: 'Authentication failed' } }));
		act(() => fromHost({ type: 'event', event: { type: 'done', reason: 'error' } }));
		expect(screen.getByRole('alert')).toHaveTextContent('Authentication failed');
		await userEvent.type(screen.getByLabelText('Message'), 'again{Enter}');
		expect(host.posted).toContainEqual({ type: 'send', text: 'again' });
	});

	it('New chat posts new_chat', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.click(screen.getByRole('button', { name: 'New chat' }));
		expect(host.posted).toContainEqual({ type: 'new_chat' });
	});

	it('keeps the unsent draft in webview state and restores it after a reload', async () => {
		const host = fakeHost();
		const first = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.type(screen.getByLabelText('Message'), 'half typed');
		expect(host.saved).toEqual({ draft: 'half typed' });
		first.unmount();

		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		expect(screen.getByLabelText('Message')).toHaveValue('half typed');
	});

	it('ignores messages that are not host messages', () => {
		render(<App host={fakeHost()} />);
		act(() => fromHost('garbage'));
		act(() => fromHost(null));
		expect(screen.getByText('Loading…')).toBeInTheDocument();
	});

	it('sends set_attachments when a chip is removed', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({ chips: [{ kind: 'file', path: 'src/app.ts', truncated: false, enabled: true }] }),
			})
		);
		await userEvent.click(screen.getByRole('button', { name: /Remove file/ }));
		expect(host.posted).toContainEqual({ type: 'set_attachments', fileEnabled: false, selectionEnabled: true });
	});

	it('shows chips on a sent message', () => {
		render(<App host={fakeHost()} />);
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({
					transcript: [
						{
							kind: 'message',
							message: { id: 'u1', role: 'user', content: 'Explain' },
							attachments: [{ kind: 'selection', path: 'src/app.ts', startLine: 3, endLine: 9, truncated: true }],
						},
					],
				}),
			})
		);
		expect(screen.getByText('src/app.ts:3-9 (truncated)')).toBeInTheDocument();
	});
});
