import type { SkillChoice } from '@mittr/protocol';
import { DiscardIcon } from './icons';

export interface SkillChipProps {
	skill: SkillChoice | undefined;
	onRemove: () => void;
}

/** The skill the user chose with / for the next message, with a way to take it back. Only its name is shown. */
export function SkillChip({ skill, onRemove }: SkillChipProps) {
	if (!skill) {
		return null;
	}
	return (
		<div className="chips skills" role="group" aria-label="Chosen skill">
			<span className="chip">
				<span className="chip-label">/{skill.name}{skill.truncated ? ' (truncated)' : ''}</span>
				<button type="button" aria-label={`Remove skill ${skill.name}`} title={`Remove skill ${skill.name}`} onClick={onRemove}>
					<DiscardIcon />
				</button>
			</span>
		</div>
	);
}
