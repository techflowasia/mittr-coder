import type { ApprovalDecision, ApprovalRequest } from '@mittr/protocol';
import type { ApprovalPort, QuestionPort, UserAnswer, UserQuestion } from '../ports';

/** What a scripted approval does: answer at once, answer after a promise the test controls, or never answer. */
export type ApprovalAnswer = ApprovalDecision | 'never' | { decision: ApprovalDecision; after: Promise<void> };

/** Scripted ApprovalPort for tests. Records every request. Running out of answers is an error, not a default. */
export class FakeApproval implements ApprovalPort {
	readonly requests: ApprovalRequest[] = [];
	private index = 0;

	constructor(private readonly answers: ApprovalAnswer[]) {}

	async request(request: ApprovalRequest, _signal: AbortSignal): Promise<ApprovalDecision> {
		this.requests.push(request);
		const answer = this.answers[this.index++];
		if (answer === undefined) {
			throw new Error(`FakeApproval has no scripted answer for request ${this.requests.length}.`);
		}
		if (answer === 'never') {
			return new Promise<ApprovalDecision>(() => undefined);
		}
		if (typeof answer === 'string') {
			return answer;
		}
		await answer.after;
		return answer.decision;
	}
}

/** What a scripted question does: answer with text, decline (null), answer after a promise, or never answer. */
export type QuestionAnswer = string | null | 'never' | { text: string; after: Promise<void> };

/** Scripted QuestionPort for tests. Records every question. */
export class FakeQuestions implements QuestionPort {
	readonly questions: UserQuestion[] = [];
	private index = 0;

	constructor(private readonly answers: QuestionAnswer[]) {}

	async ask(question: UserQuestion, _signal: AbortSignal): Promise<UserAnswer> {
		this.questions.push(question);
		const answer = this.answers[this.index++];
		if (answer === undefined) {
			throw new Error(`FakeQuestions has no scripted answer for question ${this.questions.length}.`);
		}
		if (answer === 'never') {
			return new Promise<UserAnswer>(() => undefined);
		}
		if (answer === null) {
			return { kind: 'declined' };
		}
		if (typeof answer === 'string') {
			return { kind: 'answer', text: answer };
		}
		await answer.after;
		return { kind: 'answer', text: answer.text };
	}
}
