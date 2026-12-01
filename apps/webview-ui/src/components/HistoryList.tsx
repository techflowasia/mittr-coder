import { useState } from 'react';
import type { HistoryView } from '@mittr/protocol';
import { ArrowLeftIcon } from './icons';
import { TrashIcon } from './icons';

export interface HistoryListProps {
	view: HistoryView;
	/** A reply is running: nothing can be opened or deleted until it ends or is stopped. */
	running: boolean;
	onBack: () => void;
	onOpen: (id: string) => void;
	onDelete: (id: string) => void;
	onDeleteAll: () => void;
}

function when(updatedAt: number): { iso: string; text: string } {
	const date = new Date(updatedAt);
	return { iso: Number.isFinite(updatedAt) ? date.toISOString() : '', text: Number.isFinite(updatedAt) ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '' };
}

/**
 * The saved conversations of this workspace, shown in place of the conversation. It only shows what the host
 * lists; deleting everything needs a second press here, and the host acts only on that final message.
 */
export function HistoryList({ view, running, onBack, onOpen, onDelete, onDeleteAll }: HistoryListProps) {
	const [confirming, setConfirming] = useState(false);
	return (
		<section className="history" aria-label="Saved conversations">
			<div className="history-head">
				<h2>Saved conversations</h2>
				<button type="button" title="Back" aria-label="Back" onClick={onBack}>
					<ArrowLeftIcon />
				</button>
			</div>
			{view.error && (
				<div className="history-error" role="alert">
					{view.error}
				</div>
			)}
			{running && <div className="history-note">A reply is running. Stop it, or wait, to open or delete a conversation.</div>}
			{!view.enabled ? (
				<div className="history-empty">Saving is off for this workspace. To save conversations, turn on the setting mittrCoder.history.enabled, open a folder, and trust the workspace.</div>
			) : view.entries.length === 0 ? (
				<div className="history-empty">No conversation is saved yet.</div>
			) : (
				<>
					<ul className="history-items">
						{view.entries.map((entry) => {
							const time = when(entry.updatedAt);
							return (
								<li key={entry.id} className="history-item">
									<button type="button" className="history-open" disabled={running} aria-label={`Open: ${entry.title}`} onClick={() => onOpen(entry.id)}>
										<span className="history-title">{entry.title}</span>
										<span className="history-meta">
											<time dateTime={time.iso}>{time.text}</time> · {entry.messages} {entry.messages === 1 ? 'message' : 'messages'}
										</span>
									</button>
									<button type="button" className="history-delete" disabled={running} aria-label={`Delete: ${entry.title}`} title="Delete" onClick={() => onDelete(entry.id)}>
										<TrashIcon />
										Delete
									</button>
								</li>
							);
						})}
					</ul>
					<div className="history-all">
						{confirming ? (
							<div role="group" aria-label="Confirm delete all">
								<span>Delete all saved conversations of this workspace?</span>
								<button
									type="button"
									className="history-confirm"
									disabled={running}
									title="Yes, delete all"
									onClick={() => {
										setConfirming(false);
										onDeleteAll();
									}}
								>
									<TrashIcon />
									Yes, delete all
								</button>
								<button type="button" title="Cancel" onClick={() => setConfirming(false)}>
									Cancel
								</button>
							</div>
						) : (
							<button type="button" disabled={running} title="Delete all" onClick={() => setConfirming(true)}>
								<TrashIcon />
								Delete all
							</button>
						)}
					</div>
				</>
			)}
		</section>
	);
}
