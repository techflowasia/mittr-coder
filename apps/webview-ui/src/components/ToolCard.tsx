import type { ToolCardState } from '@mittr/protocol';

const STATE_LABEL: Record<ToolCardState, string> = {
	running: 'Running…',
	waiting: 'Waiting for you',
	done: 'Done',
	failed: 'Failed',
	refused: 'Refused',
	declined: 'Declined',
	cancelled: 'Cancelled',
};

interface Props {
	summary: string;
	state: ToolCardState;
	/** Only for a failed or refused call. The UI never has what a tool returned. */
	detail?: string;
	/** The user's own auto-approve settings approved this call, so no request was shown. */
	auto?: boolean;
	/** A step of a sub-agent: shown indented under the delegation it belongs to. */
	child?: boolean;
}

/** A read-only card for one tool the assistant used: what it did, and how it ended. */
export function ToolCard({ summary, state, detail, auto, child }: Props) {
	return (
		<div className={`item tool ${state}${child ? ' child' : ''}`} role="group" aria-label={`${child ? 'Sub-agent step' : 'Tool'}: ${summary}`}>
			<div className="tool-line">
				<span className="tool-summary">{summary}</span>
				<span className="tool-state">
					{auto && <span className="tool-auto">Approved automatically · </span>}
					{STATE_LABEL[state]}
				</span>
			</div>
			{detail && (state === 'failed' || state === 'refused' || state === 'declined') && <div className="tool-detail">{detail}</div>}
		</div>
	);
}

/** A neutral message in the conversation, such as a turn that stopped early. Not an error. */
export function Notice({ text }: { text: string }) {
	return (
		<div className="item notice" role="status">
			{text}
		</div>
	);
}
