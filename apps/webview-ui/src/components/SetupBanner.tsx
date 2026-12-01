import type { KeyProviderId, SetupIssue } from '@mittr/protocol';
import { KeyIcon } from './icons';
import { SignInIcon } from './icons';
import { SettingsGearIcon } from './icons';

export interface SetupBannerProps {
	issue: SetupIssue | undefined;
	onSetKey: (provider: KeyProviderId) => void;
	onSignIn: () => void;
	onOpenSettings: () => void;
	/** `false` in a browser: there are no editor buttons, so the notice says what to do in words. */
	editorSetup?: boolean;
}

const WHERE = 'where mittr serve runs, then restart it';

export function SetupBanner({ issue, onSetKey, onSignIn, onOpenSettings, editorSetup = true }: SetupBannerProps) {
	if (!issue) {
		return null;
	}
	if (!editorSetup) {
		return (
			<div className="banner" role="status">
				{issue.kind === 'missing_key' && <span>An API key for {issue.provider} is missing. Set it in the environment {WHERE}.</span>}
				{issue.kind === 'not_signed_in' && <span>Signing in to Mittr is available in the editor only.</span>}
				{issue.kind === 'missing_model' && <span>No model is set. Enter one below, or set <code>model</code> in your mittr config file and restart mittr serve.</span>}
				{issue.kind === 'missing_base_url' && (
					<span>
						The base URL is missing. Set <code>{issue.setting}</code> in your mittr config file and restart mittr serve.
					</span>
				)}
			</div>
		);
	}
	switch (issue.kind) {
		case 'missing_key':
			return (
				<div className="banner" role="status">
					<span>An API key is needed for {issue.provider}.</span>
					<button type="button" title="Set API key" onClick={() => onSetKey(issue.provider)}>
						<KeyIcon />
						Set API key
					</button>
				</div>
			);
		case 'not_signed_in':
			return (
				<div className="banner" role="status">
					<span>Sign in to use Mittr.</span>
					<button type="button" title="Sign in" onClick={onSignIn}>
						<SignInIcon />
						Sign in
					</button>
				</div>
			);
		case 'missing_model':
			return (
				<div className="banner" role="status">
					<span>Enter a model name before sending.</span>
					<button type="button" title="Open settings" onClick={onOpenSettings}>
						<SettingsGearIcon />
						Open settings
					</button>
				</div>
			);
		case 'missing_base_url':
			return (
				<div className="banner" role="status">
					<span>
						The base URL is missing. Set <code>{issue.setting}</code>.
					</span>
					<button type="button" title="Open settings" onClick={onOpenSettings}>
						<SettingsGearIcon />
						Open settings
					</button>
				</div>
			);
	}
}
