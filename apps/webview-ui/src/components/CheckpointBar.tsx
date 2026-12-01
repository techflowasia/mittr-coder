import type { CheckpointView } from '@mittr/protocol';
import { DiscardIcon } from './icons';

const ACTION_TEXT = { restore: 'restore', delete: 'delete new file' } as const;

export interface CheckpointBarProps {
	checkpoint: CheckpointView;
	onUndo: (id: string) => void;
}

/**
 * Offered between replies when the assistant changed files: it names each file and what Undo will do for it, so
 * the click is informed. Only paths and actions come from the host, never file text.
 */
export function CheckpointBar({ checkpoint, onUndo }: CheckpointBarProps) {
	const count = checkpoint.files.length;
	return (
		<div className="checkpoint" role="region" aria-label="Last changes">
			<div className="checkpoint-text">
				<span>
					The assistant changed {count} {count === 1 ? 'file' : 'files'} in its last reply.
				</span>
				<ul className="checkpoint-files">
					{checkpoint.files.map((file) => (
						<li key={file.path}>
							<code>{file.path}</code> <span className="checkpoint-action">({ACTION_TEXT[file.action]})</span>
						</li>
					))}
				</ul>
				{checkpoint.commandRan && <span className="checkpoint-note">A command also ran; Undo does not reverse commands.</span>}
				{checkpoint.mcpRan && <span className="checkpoint-note">An MCP tool also ran; Undo does not reverse what it did.</span>}
			</div>
			<button type="button" title="Undo the assistant's latest file changes" onClick={() => onUndo(checkpoint.id)}>
				<DiscardIcon />
				Undo {count === 1 ? 'this change' : `these ${count} changes`}
			</button>
		</div>
	);
}
