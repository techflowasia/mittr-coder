import { applyToolEvent, type HostToWebview, type PanelState, type TranscriptItem } from '@mittr/protocol';

/** The UI holds no agent state of its own: it mirrors what the host last said and applies live events. */
export type ViewState = PanelState | undefined;

type MessageItem = Extract<TranscriptItem, { kind: 'message' }>;

function withItem(transcript: TranscriptItem[], id: string, update: (item: MessageItem | undefined) => TranscriptItem): TranscriptItem[] {
	const index = transcript.findIndex((i) => i.kind === 'message' && i.message.id === id);
	if (index === -1) {
		return [...transcript, update(undefined)];
	}
	const next = transcript.slice();
	next[index] = update(transcript[index] as MessageItem);
	return next;
}

let errorCounter = 0;

export function reduce(state: ViewState, message: HostToWebview): ViewState {
	switch (message.type) {
		case 'snapshot':
		case 'state':
			return message.state;
		case 'mention_results':
		case 'skill_results':
		case 'focus_chat':
		case 'fill_draft':
			// The answers belong to the message box, and focus_chat only moves focus: neither changes the conversation state.
			return state;
		case 'event': {
			if (!state) {
				return state;
			}
			const event = message.event;
			switch (event.type) {
				case 'message_delta':
					return {
						...state,
						transcript: withItem(state.transcript, event.messageId, (item) =>
							item
								? { ...item, message: { ...item.message, content: item.message.content + event.text } }
								: { kind: 'message', message: { id: event.messageId, role: 'assistant', content: event.text } }
						),
					};
				case 'message_done':
					return {
						...state,
						transcript: withItem(state.transcript, event.message.id, (item) =>
							item ? { ...item, message: { ...event.message } } : { kind: 'message', message: { ...event.message } }
						),
					};
				case 'error':
					return {
						...state,
						transcript: [...state.transcript, { kind: 'error', id: `error-${++errorCounter}`, text: event.message }],
					};
				case 'tool_call':
				case 'tool_result':
					return { ...state, transcript: applyToolEvent(state.transcript, event) };
				case 'done':
					return { ...state, running: false };
				default:
					return state;
			}
		}
	}
}
