import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { SkillSummary } from '@mittr/protocol';
import { SendIcon } from './icons';
import { DebugStopIcon } from './icons';

export interface MentionResults {
	/** The id of the search these answer. Only the latest search's answer is shown. */
	id: number;
	paths: string[];
	incomplete: boolean;
}

export interface SkillResults {
	/** The id of the search these answer. Only the latest search's answer is shown. */
	id: number;
	skills: SkillSummary[];
	/** Why no skills are offered (for example, a workspace that is not trusted). */
	reason?: string;
}

/** One row of whichever picker is open. */
interface PickerItem {
	key: string;
	label: string;
	description?: string;
}

export interface ComposerProps {
	insertDraft?: { id: number; text: string };
	/** Told, once per `insertDraft` id, whether the text was put in the box (it is not when the box has text or is off). */
	onInserted?: (id: number, applied: boolean) => void;
	onEdit?: () => void;
	modePicker?: ReactNode;
	running: boolean;
	/** The assistant is waiting on a request: the box is off, so a stray Enter cannot answer or send anything. */
	waiting?: boolean;
	initialDraft: string;
	onDraft: (draft: string) => void;
	onSend: (text: string) => void;
	onStop: () => void;
	/** Asks the host for files matching what was typed after `@`. */
	onMentionSearch?: (id: number, query: string) => void;
	/** The user chose a file in the picker. */
	onMentionChoose?: (path: string) => void;
	/** The host's latest answer to a search. */
	mentionResults?: MentionResults;
	/** Asks the host for skills matching what was typed after a leading `/`. */
	onSkillSearch?: (id: number, query: string) => void;
	/** The user chose a skill in the picker. */
	onSkillChoose?: (name: string) => void;
	/** The host's latest answer to a skill search. */
	skillResults?: SkillResults;
}

/** Longest pause between a keystroke and the search it causes. */
const SEARCH_DELAY_MS = 80;

/**
 * The `@word` the caret is at the end of, when it starts the text or follows white space (so an email address
 * does not open the picker). `start` is where the `@` is.
 */
export function mentionToken(text: string, caret: number): { start: number; query: string } | undefined {
	const match = /(^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));
	return match ? { start: match.index + match[1].length, query: match[2] } : undefined;
}

/**
 * The `/word` at the very start of the message, when the caret is at the end of it. A path ("/etc/hosts"), text after
 * a space, or a slash in the middle of the text does not open the picker. `start` is always 0.
 */
export function skillToken(text: string, caret: number): { start: number; query: string } | undefined {
	const match = /^\/([^\s/]*)$/.exec(text.slice(0, caret));
	return match ? { start: 0, query: match[1] } : undefined;
}

export function Composer({ insertDraft, onInserted, onEdit, modePicker, running, waiting = false, initialDraft, onDraft, onSend, onStop, onMentionSearch, onMentionChoose, mentionResults, onSkillSearch, onSkillChoose, skillResults }: ComposerProps) {
	const [text, setText] = useState(initialDraft);
	const [caret, setCaret] = useState(initialDraft.length);
	const [active, setActive] = useState(0);
	/** The picker the user closed with Escape (its kind and where its trigger is); it stays closed until they start another. */
	const [dismissed, setDismissed] = useState<string | undefined>(undefined);
	const box = useRef<HTMLTextAreaElement>(null);
	const latestSearch = useRef(0);
	const latestSkillSearch = useRef(0);
	const nextCaret = useRef<number | undefined>(undefined);
	const insertedId = useRef<number | undefined>(undefined);
	useEffect(() => {
		if (!insertDraft || insertedId.current === insertDraft.id) { return; }
		insertedId.current = insertDraft.id;
		if (waiting || running || text !== '') {
			onInserted?.(insertDraft.id, false);
			return;
		}
		setText(insertDraft.text);
		setCaret(insertDraft.text.length);
		nextCaret.current = insertDraft.text.length;
		onDraft(insertDraft.text);
		box.current?.focus();
		onInserted?.(insertDraft.id, true);
	}, [insertDraft, waiting, running, text, onDraft, onInserted]);

	// A leading / and an @ can never both be the trigger: a skill token has no space before the caret, a mention needs one or the start.
	const skillTok = onSkillSearch ? skillToken(text, caret) : undefined;
	const mentionTok = onMentionSearch ? mentionToken(text, caret) : undefined;
	const token = skillTok ?? mentionTok;
	const kind: 'skill' | 'mention' | undefined = skillTok ? 'skill' : mentionTok ? 'mention' : undefined;
	const tokenKey = token && kind ? `${kind}:${token.start}` : undefined;
	const open = !!token && tokenKey !== dismissed && !waiting;
	const mentionAnswer = open && kind === 'mention' && mentionResults && mentionResults.id === latestSearch.current ? mentionResults : undefined;
	const skillAnswer = open && kind === 'skill' && skillResults && skillResults.id === latestSkillSearch.current ? skillResults : undefined;
	const answered = kind === 'skill' ? skillAnswer !== undefined : mentionAnswer !== undefined;
	const items: PickerItem[] =
		kind === 'skill'
			? (skillAnswer?.skills ?? []).map((s) => ({ key: s.name, label: s.name, description: s.description }))
			: (mentionAnswer?.paths ?? []).map((p) => ({ key: p, label: p }));
	const listId = kind === 'skill' ? 'skill-list' : 'mention-list';
	const optionId = (i: number) => `${kind === 'skill' ? 'skill' : 'mention'}-option-${i}`;

	useEffect(() => {
		if (!token) {
			setDismissed(undefined);
		}
	}, [token]);

	// Ask for matches shortly after the last keystroke; a newer search makes an older answer stale.
	const query = open ? token.query : undefined;
	const searching = open ? kind : undefined;
	useEffect(() => {
		if (query === undefined || searching === undefined) {
			return;
		}
		const timer = setTimeout(() => {
			if (searching === 'skill') {
				latestSkillSearch.current += 1;
				onSkillSearch?.(latestSkillSearch.current, query);
			} else {
				latestSearch.current += 1;
				onMentionSearch?.(latestSearch.current, query);
			}
		}, SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [query, searching, onMentionSearch, onSkillSearch]);

	useEffect(() => {
		setActive(0);
	}, [mentionResults, skillResults]);

	useEffect(() => {
		// Focus only on mount, never after an approval or question changes state: Reject keeps its focus.
		if (!box.current?.disabled) {
			box.current?.focus();
		}
	}, []);

	useEffect(() => {
		if (nextCaret.current !== undefined && box.current) {
			box.current.setSelectionRange(nextCaret.current, nextCaret.current);
			nextCaret.current = undefined;
		}
	});

	const update = (value: string, position: number) => {
		setText(value);
		setCaret(position);
		onDraft(value);
	};

	const submit = () => {
		if (running || waiting || !text.trim()) {
			return;
		}
		onSend(text);
		update('', 0);
	};

	const choose = (key: string) => {
		if (!token) {
			return;
		}
		const inserted = kind === 'skill' ? `/${key} ` : `@${key} `;
		const next = text.slice(0, token.start) + inserted + text.slice(caret);
		const position = token.start + inserted.length;
		nextCaret.current = position;
		update(next, position);
		if (kind === 'skill') {
			onSkillChoose?.(key);
		} else {
			onMentionChoose?.(key);
		}
	};

	const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.nativeEvent.isComposing) {
			return;
		}
		if (open) {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				if (items.length > 0) {
					e.preventDefault();
					setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % items.length : (a - 1 + items.length) % items.length));
				}
				return;
			}
			if (e.key === 'Enter' || e.key === 'Tab') {
				// While the picker is open Enter never sends; with nothing to choose it does nothing.
				if (e.key === 'Enter' || items.length > 0) {
					e.preventDefault();
				}
				if (items.length > 0) {
					choose(items[Math.min(active, items.length - 1)].key);
				}
				return;
			}
			if (e.key === 'Escape') {
				e.preventDefault();
				setDismissed(tokenKey);
				return;
			}
		}
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			submit();
		}
	};

	return (
		<div className="composer">
			{onMentionSearch && <label className="sr-only" htmlFor="message-box">Mention a file or start typing a message</label>}
			<div className="composer-shell">
				<div className="composer-box">
					{open && (
						<div className="mention-picker" id={listId} role="listbox" aria-label={kind === 'skill' ? 'Skills' : 'Files'}>
							{!answered ? (
								<div className="mention-note">{kind === 'skill' ? 'Looking for skills…' : 'Looking for files…'}</div>
							) : items.length === 0 ? (
								<div className="mention-note">
									{kind === 'skill' ? (skillAnswer?.reason ?? 'No skill matches.') : 'No file matches.'}
								</div>
							) : (
								items.map((item, i) => (
									<div
										key={item.key}
										id={optionId(i)}
										role="option"
										aria-selected={i === Math.min(active, items.length - 1)}
										className={`mention-option${i === Math.min(active, items.length - 1) ? ' active' : ''}`}
										aria-label={item.description === undefined ? undefined : `${item.label}: ${item.description}`}
										onMouseDown={(e) => {
											e.preventDefault();
											choose(item.key);
										}}
									>
										{item.description === undefined ? (
											item.label
										) : (
											<>
												<span className="skill-name">{item.label}</span>
												<span className="skill-description">{item.description}</span>
											</>
										)}
									</div>
								))
							)}
							{mentionAnswer?.incomplete && <div className="mention-note">The list may be incomplete: this workspace has many files.</div>}
						</div>
					)}
					<textarea
						ref={box}
						id={onMentionSearch ? 'message-box' : undefined}
						aria-label="Message"
						role="combobox"
						aria-haspopup="listbox"
						aria-autocomplete="list"
						aria-expanded={open}
						aria-controls={listId}
						aria-activedescendant={open && items.length > 0 ? optionId(Math.min(active, items.length - 1)) : undefined}
						placeholder={`Message Mittr Code (Enter to send, Shift+Enter for a new line${onMentionSearch ? ', @ to mention a file' : ''}${onSkillSearch ? ', / for a skill' : ''})`}
						value={text}
						rows={3}
						disabled={waiting}
						onChange={(e) => { onEdit?.(); update(e.target.value, e.target.selectionStart); }}
						onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
						onKeyDown={onKeyDown}
					/>
					<div className="composer-controls">
						{modePicker}
						{running ? (
							<button type="button" className="stop" title="Stop the current response" onClick={onStop}>
								<DebugStopIcon />
								Stop
							</button>
						) : (
							<button type="button" className="send" title="Send message" onClick={submit} disabled={!text.trim()}>
								<SendIcon />
								Send
							</button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
