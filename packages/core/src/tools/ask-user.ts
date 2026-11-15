import type { QuestionPort } from '../ports';
import { asObject, stringField, type Parsed } from './input';
import type { Tool } from './tool';

/** Longest question shown to the user, in characters. */
export const QUESTION_MAX_CHARS = 500;
/** Most suggested answers shown, and the longest each may be. */
export const OPTIONS_MAX = 5;
export const OPTION_MAX_CHARS = 80;
/** Longest answer passed to the assistant. */
export const ANSWER_MAX_CHARS = 2000;

interface AskInput {
	question: string;
	options: string[];
	shortened: boolean;
}

function parseAsk(input: unknown): Parsed<AskInput> {
	const obj = asObject(input);
	if (!obj.ok) {
		return obj;
	}
	const question = stringField(obj.value, 'question', true);
	if (!question.ok) {
		return question;
	}
	const trimmed = question.value?.trim() ?? '';
	if (trimmed === '') {
		return { ok: false, reason: 'a "question" is required.' };
	}
	let options: string[] = [];
	const rawOptions = obj.value.options;
	if (rawOptions !== undefined && rawOptions !== null) {
		if (!Array.isArray(rawOptions) || rawOptions.some((o) => typeof o !== 'string')) {
			return { ok: false, reason: '"options" must be a list of text.' };
		}
		options = (rawOptions as string[])
			.map((o) => o.trim())
			.filter((o) => o !== '')
			.slice(0, OPTIONS_MAX)
			.map((o) => (o.length > OPTION_MAX_CHARS ? `${o.slice(0, OPTION_MAX_CHARS - 1)}…` : o));
	}
	const shortened = trimmed.length > QUESTION_MAX_CHARS;
	return {
		ok: true,
		value: { question: shortened ? `${trimmed.slice(0, QUESTION_MAX_CHARS - 1)}…` : trimmed, options, shortened },
	};
}

/**
 * The `ask_user` tool: puts a question to the user and returns their answer. Built over a port, so it exists only
 * on hosts that can ask. The limits live here so every host gets them.
 */
export function createAskUserTool(questions: QuestionPort): Tool {
	return {
		name: 'ask_user',
		description:
			'Ask the user a question and wait for the answer. Use it only when you need an answer to do the task and cannot safely guess. Optionally give a few short suggested answers. Never ask for passwords, tokens, API keys, or other secrets.',
		inputSchema: {
			type: 'object',
			properties: {
				question: { type: 'string', description: 'The question, in the user\'s language, at most 500 characters.' },
				options: {
					type: 'array',
					items: { type: 'string' },
					description: 'Optional suggested answers (at most 5, short). The user can always answer in their own words.',
				},
			},
			required: ['question'],
		},
		risk: 'none',
		prepare(input) {
			const parsed = parseAsk(input);
			if (!parsed.ok) {
				return { ok: false, reason: parsed.reason };
			}
			const { question, options, shortened } = parsed.value;
			const label = question.length > 60 ? `${question.slice(0, 59)}…` : question;
			return {
				ok: true,
				invocation: {
					summary: `Ask: ${label}`,
					run: async (context) => {
						const answer = await questions.ask({ callId: context.callId, question, options, shortened }, context.signal);
						const note = shortened ? `(Your question was shortened to ${QUESTION_MAX_CHARS} characters for the user.)\n` : '';
						if (answer.kind === 'declined' || answer.text.trim() === '') {
							return { ok: false, code: 'declined', text: `${note}The user chose not to answer.` };
						}
						const text = answer.text.trim();
						if (text.length > ANSWER_MAX_CHARS) {
							return { ok: true, text: `${note}The user answered: ${text.slice(0, ANSWER_MAX_CHARS)}\n[The answer was cut at ${ANSWER_MAX_CHARS} characters.]` };
						}
						return { ok: true, text: `${note}The user answered: ${text}` };
					},
				},
			};
		},
	};
}
