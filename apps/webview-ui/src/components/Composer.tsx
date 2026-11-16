import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

export interface MentionResults {
	/** The id of the search these answer. Only the latest search's answer is shown. */
	id: number;
	paths: string[];
	incomplete: boolean;
}

export interface ComposerProps {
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

export function Composer({ running, waiting = false, initialDraft, onDraft, onSend, onStop, onMentionSearch, onMentionChoose, mentionResults }: ComposerProps) {
	const [text, setText] = useState(initialDraft);
	const [caret, setCaret] = useState(initialDraft.length);
	const [active, setActive] = useState(0);
	/** The `@` the user closed the picker at with Escape; it stays closed until they start another. */
	const [dismissed, setDismissed] = useState<number | undefined>(undefined);
	const box = useRef<HTMLTextAreaElement>(null);
	const latestSearch = useRef(0);
	const nextCaret = useRef<number | undefined>(undefined);

	const token = mentionToken(text, caret);
	const open = !!token && !!onMentionSearch && token.start !== dismissed && !waiting;
	const results = open && mentionResults && mentionResults.id === latestSearch.current ? mentionResults : undefined;
	const items = results?.paths ?? [];

	useEffect(() => {
		if (!token) {
			setDismissed(undefined);
		}
	}, [token]);

	// Ask for matches shortly after the last keystroke; a newer search makes an older answer stale.
	const query = open ? token.query : undefined;
	useEffect(() => {
		if (query === undefined) {
			return;
		}
		const timer = setTimeout(() => {
			latestSearch.current += 1;
			onMentionSearch?.(latestSearch.current, query);
		}, SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [query, onMentionSearch]);

	useEffect(() => {
		setActive(0);
	}, [mentionResults]);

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

	const choose = (path: string) => {
		if (!token) {
			return;
		}
		const inserted = `@${path} `;
		const next = text.slice(0, token.start) + inserted + text.slice(caret);
		const position = token.start + inserted.length;
		nextCaret.current = position;
		update(next, position);
		onMentionChoose?.(path);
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
					choose(items[Math.min(active, items.length - 1)]);
				}
				return;
			}
			if (e.key === 'Escape') {
				e.preventDefault();
				setDismissed(token?.start);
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
			<div className="composer-box">
				{open && (
					<div className="mention-picker" id="mention-list" role="listbox" aria-label="Files">
						{results === undefined ? (
							<div className="mention-note">Looking for files…</div>
						) : items.length === 0 ? (
							<div className="mention-note">No file matches.</div>
						) : (
							items.map((path, i) => (
								<div
									key={path}
									id={`mention-option-${i}`}
									role="option"
									aria-selected={i === Math.min(active, items.length - 1)}
									className={`mention-option${i === Math.min(active, items.length - 1) ? ' active' : ''}`}
									onMouseDown={(e) => {
										e.preventDefault();
										choose(path);
									}}
								>
									{path}
								</div>
							))
						)}
						{results?.incomplete && <div className="mention-note">The list may be incomplete: this workspace has many files.</div>}
					</div>
				)}
				<textarea
					ref={box}
					aria-label="Message"
					role="combobox"
					aria-haspopup="listbox"
					aria-autocomplete="list"
					aria-expanded={open}
					aria-controls="mention-list"
					aria-activedescendant={open && items.length > 0 ? `mention-option-${Math.min(active, items.length - 1)}` : undefined}
					placeholder="Message Mittr Code (Enter to send, Shift+Enter for a new line, @ to mention a file)"
					value={text}
					rows={3}
					disabled={waiting}
					onChange={(e) => update(e.target.value, e.target.selectionStart)}
					onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
					onKeyDown={onKeyDown}
				/>
			</div>
			{running ? (
				<button type="button" className="stop" onClick={onStop}>
					Stop
				</button>
			) : (
				<button type="button" className="send" onClick={submit} disabled={!text.trim()}>
					Send
				</button>
			)}
		</div>
	);
}
