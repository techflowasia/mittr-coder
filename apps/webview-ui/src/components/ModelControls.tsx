import { useEffect, useState } from 'react';
import { PROVIDER_IDS, type ProviderId } from '@mittr/protocol';

const PROVIDER_LABEL: Record<ProviderId, string> = {
	anthropic: 'Anthropic',
	'openai-compatible': 'OpenAI-compatible',
	mittr: 'Mittr',
};

export interface ModelControlsProps {
	provider: ProviderId;
	model: string;
	recentModels: string[];
	disabled: boolean;
	onChange: (provider: ProviderId, model: string) => void;
}

export function ModelControls({ provider, model, recentModels, disabled, onChange }: ModelControlsProps) {
	const [draft, setDraft] = useState(model);
	useEffect(() => setDraft(model), [model]);

	const commit = () => {
		if (draft.trim() !== model) {
			onChange(provider, draft.trim());
		}
	};

	return (
		<div className="model-controls">
			<select
				aria-label="Provider"
				value={provider}
				disabled={disabled}
				onChange={(e) => onChange(e.target.value as ProviderId, draft.trim())}
			>
				{PROVIDER_IDS.map((id) => (
					<option key={id} value={id}>
						{PROVIDER_LABEL[id]}
					</option>
				))}
			</select>
			<input
				aria-label="Model"
				list="recent-models"
				value={draft}
				disabled={disabled}
				placeholder="model name"
				onChange={(e) => setDraft(e.target.value)}
				onBlur={commit}
				onKeyDown={(e) => {
					if (e.key === 'Enter') {
						commit();
					}
				}}
			/>
			<datalist id="recent-models">
				{recentModels.map((m) => (
					<option key={m} value={m} />
				))}
			</datalist>
		</div>
	);
}
