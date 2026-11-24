import { MODE_IDS, isModeId, type ModeId } from '@mittr/protocol';
import { TopDropdown } from './TopDropdown';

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
			<TopDropdown
				label="Mode"
				value={mode}
				disabled={disabled}
				options={MODE_IDS.map((id) => ({ value: id, label: MODE_LABEL[id] }))}
				onChange={(value) => {
					if (isModeId(value)) onChange(value);
				}}
			/>
		</div>
	);
}
