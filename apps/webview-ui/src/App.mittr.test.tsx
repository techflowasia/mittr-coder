import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { fakeHost, fromHost, panelState } from './fixtures';

const MODELS = [
	{ alias: 'mittr-fast', label: 'MITTR Fast' },
	{ alias: 'claude-sonnet', label: 'Claude Sonnet' },
];

const signedIn = { provider: 'mittr' as const, keyPresent: true, signedIn: true, displayName: 'Somchai' };
const signedOut = { provider: 'mittr' as const, keyPresent: false, signedIn: false };

describe('App with Mittr', () => {
	it('not signed in: one guidance banner with one Sign in button, and a Provider label of Mittr', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', model: '', providers: [signedOut], setupIssue: { kind: 'not_signed_in' }, mittrModels: [] }) }));
		expect(screen.getByText('Sign in to use Mittr.')).toBeInTheDocument();
		expect(screen.getAllByRole('button', { name: 'Sign in' })).toHaveLength(1);
		expect(screen.getByRole('button', { name: 'Provider' })).toHaveTextContent('Mittr');
		await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
		expect(host.posted.at(-1)).toEqual({ type: 'sign_in' });
	});

	it('signed in: shows the name and a Sign out that posts sign_out, with no token anywhere in the page', async () => {
		const host = fakeHost();
		const { container } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', model: 'mittr-fast', providers: [signedIn], mittrModels: MODELS }) }));
		expect(screen.getByText('Signed in as Somchai')).toBeInTheDocument();
		expect(screen.queryByText('Sign in to use Mittr.')).toBeNull();
		await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
		expect(host.posted.at(-1)).toEqual({ type: 'sign_out' });
		expect(container.textContent).not.toMatch(/token|bearer/i);
	});

	it('signed out: the Mittr model selector has no catalog options', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', model: '', providers: [signedOut], mittrModels: MODELS }) }));
		expect(screen.getByLabelText('Model').tagName).toBe('INPUT');
		expect(screen.getByLabelText('Model')).toHaveAttribute('list', 'recent-models');
		expect(screen.queryByRole('button', { name: 'Model' })).toBeNull();
	});

	it('picking a model from the list posts its alias', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', model: '', providers: [signedIn], mittrModels: MODELS }) }));
		await userEvent.click(screen.getByRole('button', { name: 'Model' }));
		await userEvent.click(screen.getByRole('option', { name: 'Claude Sonnet' }));
		expect(host.posted.at(-1)).toEqual({ type: 'set_model', provider: 'mittr', model: 'claude-sonnet' });
	});

	it('a list that arrives later replaces "No models available"', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', model: '', providers: [signedIn], mittrModels: [] }) }));
		expect(screen.getByRole('button', { name: 'Model' })).toHaveTextContent('No models available');
		expect(screen.getByRole('button', { name: 'Model' })).toBeDisabled();
		act(() => fromHost({ type: 'state', state: panelState({ provider: 'mittr', model: '', providers: [signedIn], mittrModels: MODELS }) }));
		expect(screen.getByRole('button', { name: 'Model' })).not.toBeDisabled();
		await userEvent.click(screen.getByRole('button', { name: 'Model' }));
		expect(screen.getByRole('option', { name: 'MITTR Fast' })).toBeInTheDocument();
	});

	it('other providers keep the text box and show no account bar', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ providers: [signedIn], mittrModels: MODELS }) }));
		expect(screen.getByLabelText('Model').tagName).toBe('INPUT');
		expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
	});

	it('a host without sign-in sends no list, and Mittr is a text box with no Sign out', () => {
		const host = fakeHost(undefined, { editorSetup: false });
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', model: 'x', providers: [signedIn] }) }));
		expect(screen.getByLabelText('Model').tagName).toBe('INPUT');
		expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
	});

	it('Sign out is off while a reply runs', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ running: true, provider: 'mittr', model: 'mittr-fast', providers: [signedIn], mittrModels: MODELS }) }));
		expect(screen.getByRole('button', { name: 'Sign out' })).toBeDisabled();
	});
});
