import { DiscardIcon } from './icons';

export interface MentionChipsProps {
	paths: string[];
	onRemove: (path: string) => void;
}

/** The files the user chose with @ for the next message, each with a way to take it back. */
export function MentionChips({ paths, onRemove }: MentionChipsProps) {
	if (paths.length === 0) {
		return null;
	}
	return (
		<div className="chips mentions" role="group" aria-label="Mentioned files">
			{paths.map((path) => (
				<span key={path} className="chip">
					<span className="chip-label">@{path}</span>
					<button type="button" aria-label={`Remove mention ${path}`} title={`Remove mention ${path}`} onClick={() => onRemove(path)}>
						<DiscardIcon />
					</button>
				</span>
			))}
		</div>
	);
}
