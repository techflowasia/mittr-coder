import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MittrAccount } from './MittrAccount';

function setup(props: Partial<Parameters<typeof MittrAccount>[0]> = {}) {
	const onSignIn = vi.fn();
	const onSignOut = vi.fn();
	const view = render(
		<MittrAccount
			status={{ provider: 'mittr', keyPresent: true, signedIn: true, displayName: 'Somchai' }}
			bannerOffersSignIn={false}
			disabled={false}
			onSignIn={onSignIn}
			onSignOut={onSignOut}
			{...props}
		/>
	);
	return { onSignIn, onSignOut, ...view };
}

describe('MittrAccount', () => {
	it('shows the display name and posts a sign out', async () => {
		const { onSignOut } = setup();
		expect(screen.getByText('Signed in as Somchai')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
		expect(onSignOut).toHaveBeenCalledOnce();
	});

	it('says signed in without a name when the account has none', () => {
		setup({ status: { provider: 'mittr', keyPresent: true, signedIn: true } });
		expect(screen.getByText('Signed in to Mittr')).toBeInTheDocument();
	});

	it('shows a name as text, never as markup', () => {
		setup({ status: { provider: 'mittr', keyPresent: true, signedIn: true, displayName: '<b>x</b>' } });
		expect(document.querySelector('b')).toBeNull();
		expect(screen.getByText('Signed in as <b>x</b>')).toBeInTheDocument();
	});

	it('offers Sign in when nobody is signed in and the banner does not', async () => {
		const { onSignIn } = setup({ status: { provider: 'mittr', keyPresent: false, signedIn: false } });
		await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
		expect(onSignIn).toHaveBeenCalledOnce();
	});

	it('does not offer Sign in twice when the banner already does', () => {
		const { container } = setup({ status: { provider: 'mittr', keyPresent: false, signedIn: false }, bannerOffersSignIn: true });
		expect(container).toBeEmptyDOMElement();
	});

	it('shows nothing without a Mittr status', () => {
		const { container } = setup({ status: undefined });
		expect(container).toBeEmptyDOMElement();
	});

	it('cannot sign out while a reply runs', () => {
		setup({ disabled: true });
		expect(screen.getByRole('button', { name: 'Sign out' })).toBeDisabled();
	});
});
