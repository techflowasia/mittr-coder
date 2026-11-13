import type { ProviderId, SetupIssue } from '@mittr/protocol';

export interface SetupBannerProps {
	issue: SetupIssue | undefined;
	onSetKey: (provider: ProviderId) => void;
	onOpenSettings: () => void;
}

export function SetupBanner({ issue, onSetKey, onOpenSettings }: SetupBannerProps) {
	if (!issue) {
		return null;
	}
	switch (issue.kind) {
		case 'missing_key':
			return (
				<div className="banner" role="status">
					<span>An API key is needed for {issue.provider}.</span>
					<button type="button" onClick={() => onSetKey(issue.provider)}>
						Set API key
					</button>
				</div>
			);
		case 'missing_model':
			return (
				<div className="banner" role="status">
					<span>Enter a model name before sending.</span>
					<button type="button" onClick={onOpenSettings}>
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
					<button type="button" onClick={onOpenSettings}>
						Open settings
					</button>
				</div>
			);
	}
}
