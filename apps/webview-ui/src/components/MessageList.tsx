import { useEffect, useRef } from 'react';
import type { SentAttachment, TranscriptItem } from '@mittr/protocol';
import { Markdown } from './Markdown';
import { Notice, ToolCard } from './ToolCard';

function label(a: SentAttachment): string {
	const lines = a.kind === 'selection' ? `:${a.startLine}-${a.endLine}` : '';
	return `${a.path}${lines}${a.truncated ? ' (truncated)' : ''}`;
}

export function MessageList({ items, running }: { items: TranscriptItem[]; running: boolean }) {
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
					return <ToolCard key={`tool-${item.id}`} summary={item.summary} state={item.state} detail={item.detail} />;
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
			{running && <div className="thinking" aria-hidden="true">…</div>}
		</div>
	);
}
