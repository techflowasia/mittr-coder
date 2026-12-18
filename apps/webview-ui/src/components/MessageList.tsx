import { useEffect, useRef } from 'react';
import type { PendingRequest, SentAttachment, TranscriptItem } from '@mittr/protocol';
import { Markdown } from './Markdown';
import { PendingCard } from './PendingCard';
import { Notice, ToolCard } from './ToolCard';

function label(a: SentAttachment): string {
	const lines = a.kind === 'selection' || a.kind === 'problems' ? `:${a.startLine}-${a.endLine}` : '';
	const name = a.kind === 'skill' ? `/${a.path}` : a.kind === 'problems' ? `Problems ${a.path}` : a.path;
	return `${name}${lines}${a.truncated ? ' (truncated)' : ''}`;
}

export interface MessageListProps {
	items: TranscriptItem[];
	running: boolean;
	/** The request the assistant is waiting on, shown as a card after everything else. */
	pending?: PendingRequest;
	/** Grows each time the editor reveals the chat; passed to the pending card. */
	focusRequest?: number;
	onApprove?: (id: string) => void;
	onReject?: (id: string) => void;
	onAnswer?: (id: string, answer?: string) => void;
}

export function MessageList({ items, running, pending, focusRequest, onApprove, onReject, onAnswer }: MessageListProps) {
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const el = ref.current;
		if (el) {
			el.scrollTop = el.scrollHeight;
		}
	});

	if (items.length === 0) {
		return (
			<div className="messages empty" ref={ref}>
				<p>Ask Mittr Code about the file you have open.</p>
			</div>
		);
	}
	return (
		<div className="messages" ref={ref} aria-live="polite">
			{items.map((item) => {
				if (item.kind === 'error') {
					return (
						<div key={item.id} className="item error" role="alert">
							{item.text}
						</div>
					);
				}
				if (item.kind === 'tool') {
					return <ToolCard key={`tool-${item.id}`} summary={item.summary} state={item.state} detail={item.detail} auto={item.auto === true} child={item.parentCallId !== undefined} />;
				}
				if (item.kind === 'notice') {
					return <Notice key={item.id} text={item.text} />;
				}
				if (item.kind !== 'message') {
					return null;
				}
				const { message, attachments } = item;
				return (
					<div key={message.id} className={`item ${message.role}`}>
						<div className="role">{message.role === 'user' ? 'You' : 'Mittr Code'}</div>
						{message.role === 'user' ? (
							<div className="user-text">{message.content}</div>
						) : (
							<Markdown text={message.content} />
						)}
						{attachments && attachments.length > 0 && (
							<div className="sent-chips">
								{attachments.map((a, i) => (
									<span key={i} className="chip sent">
										{label(a)}
									</span>
								))}
							</div>
						)}
					</div>
				);
			})}
			{pending && (
				<PendingCard
					key={pending.id}
					pending={pending}
					focusRequest={focusRequest}
					onApprove={(id) => onApprove?.(id)}
					onReject={(id) => onReject?.(id)}
					onAnswer={(id, answer) => onAnswer?.(id, answer)}
				/>
			)}
			{running && !pending && <div className="thinking" aria-hidden="true">…</div>}
		</div>
	);
}
