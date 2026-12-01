import type { AutoApproveKind, AutoApproveState } from '@mittr/protocol';
import { PlayIcon } from './icons';
import { DebugPauseIcon } from './icons';

const KIND_TEXT: Record<AutoApproveKind, string> = {
	edit_file: 'edits to files',
	create_file: 'new files',
	commands: 'listed commands',
};

function list(items: string[]): string {
	return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export interface AutoApproveBarProps {
	state: AutoApproveState;
	onPause: (paused: boolean) => void;
}

/**
 * Shown while the user's settings approve some kinds of call without asking, so that this is never silent. The
 * button makes every call ask again at once; it can only make the tab ask more, never less.
 */
export function AutoApproveBar({ state, onPause }: AutoApproveBarProps) {
	return (
		<div className={`auto-approve ${state.paused ? 'paused' : 'on'}`} role="region" aria-label="Auto-approve">
			<span className="auto-approve-text">
				{state.paused ? 'Auto-approve is paused: every call asks.' : `Auto-approve is on: ${list(state.kinds.map((k) => KIND_TEXT[k]))} are approved without asking.`}
			</span>
			<button type="button" title={state.paused ? 'Resume auto-approve' : 'Pause auto-approve and ask every time'} onClick={() => onPause(!state.paused)}>
				{state.paused ? <><PlayIcon /> Resume</> : <><DebugPauseIcon /> Ask me every time</>}
			</button>
		</div>
	);
}
