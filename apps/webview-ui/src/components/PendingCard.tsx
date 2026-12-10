import { useEffect, useRef, useState } from 'react';
import type { Destination, DiffLine, DiffView, PendingRequest } from '@mittr/protocol';
import { CheckIcon } from './icons';
import { CloseIcon } from './icons';
import { CircleSlashIcon } from './icons';

const PROVIDER_LABEL: Record<Destination['provider'], string> = {
	anthropic: 'Anthropic',
	'openai-compatible': 'an OpenAI-compatible server',
	mittr: 'Mittr',
};

export interface PendingCardProps {
	pending: PendingRequest;
	onApprove: (id: string) => void;
	onReject: (id: string) => void;
	/** `answer` is undefined when the user declines to answer. */
	onAnswer: (id: string, answer?: string) => void;
	/** Grows each time the editor reveals the chat; an approval takes it as a cue to focus Reject again. */
	focusRequest?: number;
}

const MARK: Record<DiffLine['kind'], string> = { context: ' ', add: '+', remove: '-', gap: '\u22EF' };
const KIND_LABEL: Record<DiffLine['kind'], string> = { context: 'unchanged', add: 'added', remove: 'removed', gap: 'lines not shown' };

/**
 * The change as the host worked it out, as plain text: every line starts with a mark character, so added and
 * removed lines are told apart without colour. Nothing here is parsed as markup.
 */
function Diff({ diff }: { diff: DiffView }) {
	return (
		<div className="diff-wrap">
			<div className="pending-detail">
				{diff.added} added, {diff.removed} removed
			</div>
			<div className="diff" role="group" aria-label="The change">
				{diff.lines.map((line, i) => (
					<div key={i} className={`diff-line ${line.kind}`} title={KIND_LABEL[line.kind]}>
						<span className="mark" aria-hidden="true">
							{MARK[line.kind]}
						</span>
						<span className="diff-text">
							{line.kind === 'gap' ? '' : line.text}
							{line.shortened ? ' \u2026 (line cut)' : ''}
						</span>
					</div>
				))}
			</div>
			{diff.omitted > 0 && (
				<div className="pending-detail">
					{diff.omitted} more {diff.omitted === 1 ? 'line' : 'lines'} of the change {diff.omitted === 1 ? 'is' : 'are'} not shown.
				</div>
			)}
		</div>
	);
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

function ApprovalCard({ pending, onApprove, onReject, focusRequest }: PendingCardProps & { pending: Extract<PendingRequest, { kind: 'approval' }> }) {
	const rejectRef = useRef<HTMLButtonElement>(null);
	const [sent, setSent] = useState(false);
	useEffect(() => {
		const focusReject = () => rejectRef.current?.focus();
		focusReject();
		// The editor may focus the iframe after its initial snapshot has mounted.
		window.addEventListener('focus', focusReject);
		return () => window.removeEventListener('focus', focusReject);
		// focusRequest grows when the editor reveals the chat: run again so Reject takes focus back.
	}, [pending.id, focusRequest]);
	const destination = destinationText(pending.destination);
	const changing = pending.change !== undefined;
	const command = pending.command;
	const mcp = pending.mcp;
	const skill = pending.skill;
	const answer = (approve: boolean) => {
		if (sent) {
			return;
		}
		setSent(true);
		(approve ? onApprove : onReject)(pending.id);
	};
	return (
		<div className="item pending approval" role="group" aria-label="Approval needed">
			<div className="pending-heading">
				{skill ? 'The assistant asks to load a skill' : mcp ? 'The assistant asks to call a tool of an MCP server' : command ? 'The assistant asks to run a command' : changing ? 'The assistant asks to change a file' : 'The assistant asks your permission'}
			</div>
			{pending.subAgent && <div className="pending-detail">A sub-agent is asking, not the assistant itself.</div>}
			<div className="pending-title">{pending.title}</div>
			{pending.path && <div className="pending-detail">File: {pending.path}</div>}
			{skill && <div className="pending-detail">Skill: {skill.name}</div>}
			{skill && skill.description && <div className="pending-detail">From the skill file: {skill.description}</div>}
			{mcp && <div className="pending-detail">Server: {mcp.server}</div>}
			{mcp && <div className="pending-detail">Tool: {mcp.tool}</div>}
			{mcp && (
				<pre className="command" aria-label="The arguments">
					{mcp.arguments}
				</pre>
			)}
			{mcp?.cut && <div className="pending-detail">The arguments are cut here; the server gets all of them.</div>}
			{command?.folder && <div className="pending-detail">Folder: {command.folder}</div>}
			{command && (
				<pre className="command" aria-label="The command">
					{command.text}
				</pre>
			)}
			{command && <div className="pending-detail">Time limit: {command.timeoutSeconds} seconds.</div>}
			{pending.change === 'create' && <div className="pending-detail">This is a new file.</div>}
			{pending.diff && <Diff diff={pending.diff} />}
			{skill ? (
				<div className="pending-detail">
					If you approve, the text of this skill is sent to {destination ?? 'the model'}. It was written in this workspace and gives no permission.
				</div>
			) : mcp ? (
				<div className="pending-detail">
					The server gets these arguments and can act with its own permissions. What it returns is sent to {destination ?? 'the model'}.
				</div>
			) : command ? (
				<div className="pending-detail">
					Runs on your computer with your permissions. Its output is sent to {destination ?? 'the model'}.
				</div>
			) : changing ? (
				<div className="pending-detail">If you approve, this change is written to the file.</div>
			) : destination ? (
				<div className="pending-detail">If you approve, the text of the file is sent to {destination}.</div>
			) : (
				<div className="pending-detail">If you approve, the text of the file is sent to the model.</div>
			)}
			<div className="actions">
				<button type="button" ref={rejectRef} className="reject" disabled={sent} title="Reject requested action" onClick={() => answer(false)}>
					<CloseIcon />
					Reject
				</button>
				<button type="button" className="approve" disabled={sent} title="Approve requested action" onClick={() => answer(true)}>
					<CheckIcon />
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
						<button key={option} type="button" disabled={sent} title={`Answer: ${option}`} onClick={() => send(option)}>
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
				<button type="button" className="send" disabled={sent || !text.trim()} title="Send answer to assistant" onClick={() => send(text)}>
					Send answer
				</button>
				<button type="button" disabled={sent} title="Decline to answer" onClick={() => send(undefined)}>
					<CircleSlashIcon />
					Don&apos;t answer
				</button>
			</div>
			<div className="pending-detail">Your answer is sent to the model.</div>
		</div>
	);
}
