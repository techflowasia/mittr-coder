import { SignInIcon } from './icons';

export interface SignInGateProps {
	onSignIn: () => void;
}

/** What the panel shows when Mittr is chosen and nobody is signed in: one Login button and nothing else. */
export function SignInGate({ onSignIn }: SignInGateProps) {
	return (
		<div className="signin-gate">
			<button type="button" className="signin-gate-button" onClick={onSignIn}>
				<SignInIcon />
				Login
			</button>
		</div>
	);
}
