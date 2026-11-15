import { useEffect, useRef, useState } from 'react';
import type { Destination, PendingRequest } from '@mittr/protocol';

const PROVIDER_LABEL: Record<Destination['provider'], string> = {
	anthropic: 'Anthropic',
	'openai-compatible': 'an OpenAI-compatible server',
};

export interface PendingCardProps {
	pending: PendingRequest;
	onApprove: (id: string) => void;
	onReject: (id: string) => void;
	/** `answer` is undefined when the user declines to answer. */
	onAnswer: (id: string, answer?: string) => void;
}

function destinationText(destination: Destination | undefined): string | undefined {
	if (!destination) {
		return undefined;
	}
	const provider = PROVIDER_LABEL[destination.provider];
	return destination.host ? `${provider} (${destination.host})` : provider;
}

/**
 * The card for a request the assistant is waiting on. Everything shown comes from the host's pending request.
 * For an approval, Reject comes first and holds the keyboard focus, so a stray Enter or Space cannot approve.
 * A card posts its answer once: after the first press its buttons are off until the host replies.
 */
export function PendingCard(props: PendingCardProps) {
	return props.pending.kind === 'approval' ? <ApprovalCard {...props} pending={props.pending} /> : <QuestionCard {...props} pending={props.pending} />;
}

function ApprovalCard({ pending, onApprove, onReject }: PendingCardProps & { pending: Extract<PendingRequest, { kind: 'approval' }> }) {
	const rejectRef = useRef<HTMLButtonElement>(null);
	const [sent, setSent] = useState(false);
	useEffect(() => {
		rejectRef.current?.focus();
	}, [pending.id]);
	const destination = destinationText(pending.destination);
	const answer = (approve: boolean) => {
		if (sent) {
			return;
		}
		setSent(true);
		(approve ? onApprove : onReject)(pending.id);
	};
	return (
		<div className="item pending approval" role="group" aria-label="Approval needed">
			<div className="pending-heading">The assistant asks your permission</div>
			<div className="pending-title">{pending.title}</div>
			{pending.path && <div className="pending-detail">File: {pending.path}</div>}
			{destination ? (
				<div className="pending-detail">If you approve, the text of the file is sent to {destination}.</div>
			) : (
				<div className="pending-detail">If you approve, the text of the file is sent to the model.</div>
			)}
			<div className="actions">
				<button type="button" ref={rejectRef} className="reject" disabled={sent} onClick={() => answer(false)}>
					Reject
				</button>
				<button type="button" className="approve" disabled={sent} onClick={() => answer(true)}>
					Approve
				</button>
			</div>
		</div>
	);
}

function QuestionCard({ pending, onAnswer }: PendingCardProps & { pending: Extract<PendingRequest, { kind: 'question' }> }) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [text, setText] = useState('');
	const [sent, setSent] = useState(false);
	useEffect(() => {
		inputRef.current?.focus();
	}, [pending.id]);
	const send = (answer?: string) => {
		if (sent) {
			return;
		}
		setSent(true);
		onAnswer(pending.id, answer);
	};
	return (
		<div className="item pending question" role="group" aria-label="Question from the assistant">
			<div className="pending-heading">The assistant asks:</div>
			<div className="pending-title">{pending.question}</div>
			{pending.shortened && <div className="pending-detail">(The question was shortened.)</div>}
			{pending.options.length > 0 && (
				<div className="actions suggestions">
					{pending.options.map((option) => (
						<button key={option} type="button" disabled={sent} onClick={() => send(option)}>
							{option}
						</button>
					))}
				</div>
			)}
			<div className="answer-row">
				<input
					ref={inputRef}
					type="text"
					aria-label="Your answer"
					placeholder="Type your answer"
					value={text}
					disabled={sent}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === 'Enter' && !e.nativeEvent.isComposing && text.trim()) {
							e.preventDefault();
							send(text);
						}
					}}
				/>
				<button type="button" className="send" disabled={sent || !text.trim()} onClick={() => send(text)}>
					Send answer
				</button>
				<button type="button" disabled={sent} onClick={() => send(undefined)}>
					Don&apos;t answer
				</button>
			</div>
			<div className="pending-detail">Your answer is sent to the model.</div>
		</div>
	);
}
