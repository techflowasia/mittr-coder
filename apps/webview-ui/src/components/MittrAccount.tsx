import type { ProviderStatus } from '@mittr/protocol';
import { SignOutIcon } from './icons';

export interface MittrAccountProps {
	/** The status of the `mittr` provider, when the chosen provider is Mittr and the host has sign-in. */
	status: ProviderStatus | undefined;
	disabled: boolean;
	onSignOut: () => void;
}

/** Who is signed in to Mittr, with Sign out. Nothing when nobody is: the panel then shows only Login. The name is text from the account, shown as text. */
export function MittrAccount({ status, disabled, onSignOut }: MittrAccountProps) {
	if (!status?.signedIn) {
		return null;
	}
	return (
		<div className="account" role="status">
			<span className="account-name">{status.displayName ? `Signed in as ${status.displayName}` : 'Signed in to Mittr'}</span>
			<button type="button" disabled={disabled} title="Sign out" onClick={onSignOut}>
				<SignOutIcon />
				Sign out
			</button>
		</div>
	);
}
