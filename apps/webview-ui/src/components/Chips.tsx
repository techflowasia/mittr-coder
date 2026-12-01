import type { ContextChip } from '@mittr/protocol';
import { AddIcon } from './icons';
import { DiscardIcon } from './icons';

function label(chip: ContextChip): string {
	const lines = chip.kind === 'selection' ? `:${chip.startLine}-${chip.endLine}` : '';
	return `${chip.path}${lines}`;
}

export interface ChipsProps {
	chips: ContextChip[];
	notice?: string;
	onToggle: (fileEnabled: boolean, selectionEnabled: boolean) => void;
}

export function Chips({ chips, notice, onToggle }: ChipsProps) {
	const enabled = (kind: ContextChip['kind']) => chips.find((c) => c.kind === kind)?.enabled ?? true;
	const toggle = (chip: ContextChip) => {
		const file = chip.kind === 'file' ? !chip.enabled : enabled('file');
		const selection = chip.kind === 'selection' ? !chip.enabled : enabled('selection');
		onToggle(file, selection);
	};

	if (chips.length === 0 && !notice) {
		return null;
	}
	return (
		<div className="chips">
			{chips.map((chip) => (
				<span key={chip.kind} className={`chip${chip.enabled ? '' : ' off'}`}>
					<span className="chip-label">
						{chip.kind === 'selection' ? 'Selection ' : ''}
						{label(chip)}
						{chip.truncated ? ' (truncated)' : ''}
					</span>
					<button
						type="button"
						aria-label={`${chip.enabled ? 'Remove' : 'Add'} ${chip.kind} ${label(chip)}`}
						title={chip.enabled ? `Remove ${chip.kind} ${label(chip)}` : `Add ${chip.kind} ${label(chip)}`}
						onClick={() => toggle(chip)}
					>
						{chip.enabled ? <DiscardIcon /> : <AddIcon />}
					</button>
				</span>
			))}
			{notice && <span className="notice">{notice}</span>}
		</div>
	);
}
