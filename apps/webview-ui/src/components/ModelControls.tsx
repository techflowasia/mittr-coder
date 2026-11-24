import { useEffect, useState } from 'react';
import { PROVIDER_IDS, type ModelOption, type ProviderId } from '@mittr/protocol';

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
	/** The models of the signed-in Mittr account. When present, Mittr is chosen from this list instead of typed. */
	mittrModels?: ModelOption[];
	onChange: (provider: ProviderId, model: string) => void;
}

export function ModelControls({ provider, model, recentModels, disabled, mittrModels, onChange }: ModelControlsProps) {
	const [draft, setDraft] = useState(model);
	useEffect(() => setDraft(model), [model]);

	const commit = () => {
		if (draft.trim() !== model) {
			onChange(provider, draft.trim());
		}
	};

	const fromList = provider === 'mittr' && mittrModels !== undefined;
	// An alias belongs to Mittr's list: it is never carried over to another provider, and nothing typed is carried to Mittr.
	const changeProvider = (next: ProviderId) => {
		if (next === 'mittr' || provider === 'mittr') {
			const keep = next === 'mittr' && mittrModels?.some((m) => m.alias === draft.trim()) ? draft.trim() : '';
			onChange(next, keep);
			return;
		}
		onChange(next, draft.trim());
	};
	// A model the list no longer has (withdrawn) is still shown, so the chat never silently shows another one.
	const known = mittrModels?.some((m) => m.alias === model) ?? false;

	return (
		<fieldset className="model-controls" disabled={disabled}>
			<legend>Provider and model</legend>
			<label className="control-label">
				<span>Provider</span>
				<select aria-label="Provider" value={provider} onChange={(e) => changeProvider(e.target.value as ProviderId)}>
					{PROVIDER_IDS.map((id) => (
						<option key={id} value={id}>
							{PROVIDER_LABEL[id]}
						</option>
					))}
				</select>
			</label>
			{fromList ? (
				<label className="control-label model-picker-label">
					<span>Model</span>
					<select aria-label="Model" value={model} disabled={mittrModels.length === 0} onChange={(e) => onChange('mittr', e.target.value)}>
						{model === '' && <option value="">{mittrModels.length === 0 ? 'No models available' : 'Choose a model'}</option>}
						{model !== '' && !known && <option value={model}>{`${model} (not available)`}</option>}
						{mittrModels.map((m) => (
							<option key={m.alias} value={m.alias} title={m.description}>
								{m.label}{m.description ? ` — ${m.description}` : ''}
							</option>
						))}
					</select>
				</label>
			) : (
				<>
					<label className="control-label model-picker-label">
						<span>Model</span>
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
					</label>
					<datalist id="recent-models">
						{recentModels.map((m) => (
							<option key={m} value={m} />
						))}
					</datalist>
				</>
			)}
		</fieldset>
	);
}
