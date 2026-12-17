import type { ContextChip } from '@mittr/protocol';
import { AddIcon } from './icons';
import { DiscardIcon } from './icons';

function label(chip: ContextChip): string {
	const lines = chip.kind === 'selection' || chip.kind === 'pinned_selection' ? `:${chip.startLine}-${chip.endLine}` : '';
	return `${chip.path}${lines}`;
}

/** What the chip is called, for its text and its button's accessible name. */
function title(chip: ContextChip): string {
	switch (chip.kind) {
		case 'pinned_selection':
			return `Pinned selection ${label(chip)}`;
		case 'problems':
			return `Problems (${chip.count ?? 0}) in ${chip.path}:${chip.startLine}-${chip.endLine}`;
		case 'selection':
			return `Selection ${label(chip)}`;
		default:
			return label(chip);
	}
}

export interface ChipsProps {
	chips: ContextChip[];
	notice?: string;
	onToggle: (fileEnabled: boolean, selectionEnabled: boolean) => void;
	/** Removes a chip pinned by an editor quick action. Removing the selection also removes its problems. */
	onRemovePinned?: (kind: 'selection' | 'problems') => void;
}

export function Chips({ chips, notice, onToggle, onRemovePinned }: ChipsProps) {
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
			{chips.map((chip) => {
				const pinned = chip.kind === 'pinned_selection' || chip.kind === 'problems';
				// A pinned chip is only ever removed; a live chip can be turned off and on again.
				const name = pinned ? `Remove ${title(chip)}` : `${chip.enabled ? 'Remove' : 'Add'} ${chip.kind} ${label(chip)}`;
				return (
					<span key={chip.kind} className={`chip${chip.enabled ? '' : ' off'}${pinned ? ' pinned' : ''}`}>
						<span className="chip-label">
							{title(chip)}
							{chip.truncated ? ' (truncated)' : ''}
						</span>
						<button
							type="button"
							aria-label={name}
							title={name}
							onClick={() => (pinned ? onRemovePinned?.(chip.kind === 'problems' ? 'problems' : 'selection') : toggle(chip))}
						>
							{pinned || chip.enabled ? <DiscardIcon /> : <AddIcon />}
						</button>
					</span>
				);
			})}
			{notice && <span className="notice">{notice}</span>}
		</div>
	);
}
