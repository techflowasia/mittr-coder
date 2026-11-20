import type { ApprovalPort, QuestionPort, UserAnswer, UserQuestion } from '@mittr/core';
import type { ApprovalDecision, ApprovalRequest, Destination, PendingRequest, WebviewToHost } from '@mittr/protocol';

/** Safety limit on an answer taken from the UI. The core cuts it again to its own, smaller limit. */
export const ANSWER_SAFETY_LIMIT = 20_000;

export type PendingResponse = Extract<WebviewToHost, { type: 'approval_response' | 'question_response' }>;

export interface PendingInteractionsOptions {
	/** Names a question. Approvals are named by the request. Use a random id so one cannot be guessed. */
	newId: () => string;
	/** Where an approval's text would go, asked when the approval is queued. */
	destination: () => Destination | undefined;
	/** The folder a command would run in, asked when a command request is queued. */
	folder?: () => string | undefined;
	/** Called whenever the open request, or how many are waiting, changes. */
	onChange: () => void;
}

interface Entry {
	view: PendingRequest;
	settle(cancelled: boolean, response?: PendingResponse): void;
}

/**
 * The requests the assistant is waiting on. It is the whole answering surface: `respond` takes a request's
 * answer only from a response of the matching kind that names the request open right now, so a stale,
 * repeated, mismatched, or unprompted response changes nothing. Requests wait in a queue and only the first is
 * open, which is what makes "the second only after the first is answered" a property of this class.
 */
export class PendingInteractions implements ApprovalPort, QuestionPort {
	private readonly queue: Entry[] = [];

	constructor(private readonly options: PendingInteractionsOptions) {}

	/** The request that is open now, in the shape the UI shows. */
	current(): PendingRequest | undefined {
		return this.queue[0]?.view;
	}

	/** How many requests are open or waiting behind it. */
	count(): number {
		return this.queue.length;
	}

	request(request: ApprovalRequest, signal: AbortSignal): Promise<ApprovalDecision> {
		// Where text would be sent matters for a read; a change to a file sends nothing but counts to the model.
		const destination = request.change ? undefined : this.options.destination();
		const folder = request.command ? this.options.folder?.() : undefined;
		const view: PendingRequest = {
			kind: 'approval',
			id: request.id,
			callId: request.callId,
			title: request.summary,
			...(request.path ? { path: request.path } : {}),
			...(destination ? { destination } : {}),
			...(request.change ? { change: request.change } : {}),
			...(request.diff ? { diff: request.diff } : {}),
			...(request.mcp ? { mcp: request.mcp } : {}),
			...(request.skill ? { skill: request.skill } : {}),
			// Set by the host when a sub-agent is asking; never from anything the assistant wrote.
			...(request.subAgent ? { subAgent: true as const } : {}),
			// The folder is the host's own knowledge, like the destination; the tool does not know it.
			...(request.command ? { command: { ...request.command, ...(folder ? { folder } : {}) } } : {}),
		};
		return this.enqueue<ApprovalDecision>(view, signal, 'reject', (response) =>
			response?.type === 'approval_response' ? response.decision : 'reject'
		);
	}

	ask(question: UserQuestion, signal: AbortSignal): Promise<UserAnswer> {
		const view: PendingRequest = {
			kind: 'question',
			id: this.options.newId(),
			callId: question.callId,
			question: question.question,
			options: question.options,
			shortened: question.shortened,
		};
		return this.enqueue<UserAnswer>(view, signal, { kind: 'declined' }, (response) => {
			if (response?.type === 'question_response' && response.answer !== undefined) {
				return { kind: 'answer', text: response.answer.slice(0, ANSWER_SAFETY_LIMIT) };
			}
			return { kind: 'declined' };
		});
	}

	/** Answers the open request when the response is for it. Returns whether it was taken. */
	respond(response: PendingResponse): boolean {
		const open = this.queue[0];
		if (!open || open.view.id !== response.id) {
			return false;
		}
		const matches =
			(open.view.kind === 'approval' && response.type === 'approval_response') ||
			(open.view.kind === 'question' && response.type === 'question_response');
		if (!matches) {
			return false;
		}
		open.settle(false, response);
		return true;
	}

	/** Closes every request, as a stop or a new chat does. Each ends as if the user had not agreed. */
	cancelAll(): void {
		for (const entry of [...this.queue]) {
			entry.settle(true);
		}
	}

	private enqueue<T>(view: PendingRequest, signal: AbortSignal, whenCancelled: T, answerOf: (response?: PendingResponse) => T): Promise<T> {
		return new Promise<T>((resolve) => {
			let done = false;
			const entry: Entry = {
				view,
				settle: (cancelled, response) => {
					if (done) {
						return;
					}
					done = true;
					signal.removeEventListener('abort', onAbort);
					const index = this.queue.indexOf(entry);
					if (index !== -1) {
						this.queue.splice(index, 1);
					}
					resolve(cancelled ? whenCancelled : answerOf(response));
					this.options.onChange();
				},
			};
			const onAbort = () => entry.settle(true);
			if (signal.aborted) {
				resolve(whenCancelled);
				return;
			}
			signal.addEventListener('abort', onAbort, { once: true });
			this.queue.push(entry);
			this.options.onChange();
		});
	}
}
