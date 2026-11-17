import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConnectionGate } from './ConnectionGate';
import type { Connection, WebHost } from './web-host';

function fakeWebHost(initial: Connection) {
	let state = initial;
	const listeners = new Set<(s: Connection) => void>();
	const host = {
		connection: () => state,
		onConnection: (l: (s: Connection) => void) => {
			listeners.add(l);
			l(state);
			return () => void listeners.delete(l);
		},
	} as unknown as WebHost;
	return { host, set: (s: Connection) => act(() => void ((state = s), listeners.forEach((l) => l(s)))) };
}

describe('ConnectionGate', () => {
	it('shows the page while connected, with no notice', () => {
		const { host } = fakeWebHost('connected');
		render(
			<ConnectionGate host={host}>
				<textarea aria-label="Message" />
			</ConnectionGate>
		);
		expect(screen.getByLabelText('Message')).toBeEnabled();
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('says it is reconnecting and disables the page, keeping what was typed, and recovers', () => {
		const { host, set } = fakeWebHost('connected');
		render(
			<ConnectionGate host={host}>
				<textarea aria-label="Message" defaultValue="half typed" />
			</ConnectionGate>
		);
		set('reconnecting');
		expect(screen.getByRole('status')).toHaveTextContent(/Reconnecting/);
		expect(screen.getByLabelText('Message')).toBeDisabled();
		expect(screen.getByLabelText('Message')).toHaveValue('half typed');
		set('connected');
		expect(screen.getByLabelText('Message')).toBeEnabled();
		expect(screen.getByLabelText('Message')).toHaveValue('half typed');
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('replaces the app with an explanation when the token is refused or the server is locked', () => {
		for (const [state, text] of [['refused', /open the address that mittr serve printed/i], ['locked', /five pages|wrong tokens/i]] as const) {
			const { host } = fakeWebHost(state);
			const { container, unmount } = render(
				<ConnectionGate host={host}>
					<textarea aria-label="Message" />
				</ConnectionGate>
			);
			expect(screen.getByRole('alert')).toHaveTextContent(text);
			expect(container.querySelector('textarea')).toBeNull();
			unmount();
		}
	});
});
