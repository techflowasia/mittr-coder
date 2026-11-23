import type { ProviderStatus } from '@mittr/protocol';

export interface MittrAccountProps {
	/** The status of the `mittr` provider, when the chosen provider is Mittr and the host has sign-in. */
	status: ProviderStatus | undefined;
	/** The banner already offers Sign in for this, so the bar does not offer it a second time. */
	bannerOffersSignIn: boolean;
	disabled: boolean;
	onSignIn: () => void;
	onSignOut: () => void;
}

/** Who is signed in to Mittr, with Sign out; or Sign in when nobody is. The name is text from the account, shown as text. */
export function MittrAccount({ status, bannerOffersSignIn, disabled, onSignIn, onSignOut }: MittrAccountProps) {
	if (!status) {
		return null;
	}
	if (status.signedIn) {
		return (
			<div className="account" role="status">
				<span className="account-name">{status.displayName ? `Signed in as ${status.displayName}` : 'Signed in to Mittr'}</span>
				<button type="button" disabled={disabled} onClick={onSignOut}>
					Sign out
				</button>
			</div>
		);
	}
	if (bannerOffersSignIn) {
		return null;
	}
	return (
		<div className="account" role="status">
			<span className="account-name">Not signed in to Mittr.</span>
			<button type="button" disabled={disabled} onClick={onSignIn}>
				Sign in
			</button>
		</div>
	);
}
