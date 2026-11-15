import { useState, type KeyboardEvent } from 'react';

export interface ComposerProps {
	running: boolean;
	/** The assistant is waiting on a request: the box is off, so a stray Enter cannot answer or send anything. */
	waiting?: boolean;
	initialDraft: string;
	onDraft: (draft: string) => void;
	onSend: (text: string) => void;
	onStop: () => void;
}

export function Composer({ running, waiting = false, initialDraft, onDraft, onSend, onStop }: ComposerProps) {
	const [text, setText] = useState(initialDraft);

	const update = (value: string) => {
		setText(value);
		onDraft(value);
	};

	const submit = () => {
		if (running || waiting || !text.trim()) {
			return;
		}
		onSend(text);
		update('');
	};

	const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
			e.preventDefault();
			submit();
		}
	};

	return (
		<div className="composer">
			<textarea
				aria-label="Message"
				placeholder="Message Mittr Code (Enter to send, Shift+Enter for a new line)"
				value={text}
				rows={3}
				disabled={waiting}
				onChange={(e) => update(e.target.value)}
				onKeyDown={onKeyDown}
			/>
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
