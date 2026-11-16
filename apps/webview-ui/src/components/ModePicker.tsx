import { MODE_IDS, isModeId, type ModeId } from '@mittr/protocol';

const MODE_LABEL: Record<ModeId, string> = { code: 'Code', architect: 'Architect', debug: 'Debug' };

/** What each mode lets the assistant do, shown under the picker so the choice is clear before it is made. */
const MODE_HINT: Record<ModeId, string> = {
	code: 'Can read, edit files and run commands, with your approval.',
	architect: 'Can only read and plan. No edits, no commands.',
	debug: 'Can read and run commands with your approval. No edits.',
};

export interface ModePickerProps {
	mode: ModeId;
	/** True while a reply runs: the mode changes only between turns. */
	disabled: boolean;
	onChange: (mode: ModeId) => void;
}

export function ModePicker({ mode, disabled, onChange }: ModePickerProps) {
	return (
		<div className="mode-picker">
			<select
				aria-label="Mode"
				aria-describedby="mode-hint"
				value={mode}
				disabled={disabled}
				onChange={(e) => {
					if (isModeId(e.target.value)) {
						onChange(e.target.value);
					}
				}}
			>
				{MODE_IDS.map((id) => (
					<option key={id} value={id}>
						{MODE_LABEL[id]}
					</option>
				))}
			</select>
			<span id="mode-hint" className="mode-hint">
				{MODE_HINT[mode]}
			</span>
		</div>
	);
}
