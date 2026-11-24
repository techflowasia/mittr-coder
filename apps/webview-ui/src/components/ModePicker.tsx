import { MODE_IDS, isModeId, type ModeId } from '@mittr/protocol';

const MODE_LABEL: Record<ModeId, string> = { code: 'Code', architect: 'Architect', debug: 'Debug' };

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
		</div>
	);
}
