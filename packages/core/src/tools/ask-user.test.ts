import * as assert from 'node:assert';
import { test } from 'node:test';
import type { HistoryMessage } from '@mittr/protocol';
import { runChatTurn } from '../agent';
import { CollectingEventSink, FakeProvider, FakeQuestions, toolHistoryProblem } from '../testing';
import { ANSWER_MAX_CHARS, OPTIONS_MAX, OPTION_MAX_CHARS, QUESTION_MAX_CHARS, createAskUserTool } from './ask-user';
import { prepareCall, ToolRegistry, type ToolOutput } from './tool';

function ask(questions: FakeQuestions, input: unknown, signal = new AbortController().signal): Promise<ToolOutput> & { summary: string } {
	const prepared = prepareCall(new ToolRegistry([createAskUserTool(questions)]), { id: 'call-7', name: 'ask_user', input });
	return Object.assign(prepared.run({ signal }), { summary: prepared.summary });
}

test('a free-text answer goes back to the assistant as what the user answered', async () => {
	const questions = new FakeQuestions(['staging']);
	const out = await ask(questions, { question: 'Which environment should I check?' });
	assert.deepStrictEqual(out, { ok: true, text: 'The user answered: staging' });
	assert.deepStrictEqual(questions.questions, [{ callId: 'call-7', question: 'Which environment should I check?', options: [], shortened: false }]);
});

test('suggested answers are shown, and picking one returns it like any answer', async () => {
	const questions = new FakeQuestions(['production']);
	const out = await ask(questions, { question: 'Which?', options: ['staging', 'production'] });
	assert.deepStrictEqual(questions.questions[0].options, ['staging', 'production']);
	assert.strictEqual(out.text, 'The user answered: production');
});

test('declining returns a declined result that says the user chose not to answer', async () => {
	const out = await ask(new FakeQuestions([null]), { question: 'Which?' });
	assert.deepStrictEqual(out, { ok: false, code: 'declined', text: 'The user chose not to answer.' });
	const blank = await ask(new FakeQuestions(['   ']), { question: 'Which?' });
	assert.deepStrictEqual([blank.ok, blank.code], [false, 'declined'], 'an empty answer counts as declining');
});

test('a question longer than the limit is cut, marked, and the assistant is told', async () => {
	const questions = new FakeQuestions(['ok']);
	const out = await ask(questions, { question: 'q'.repeat(QUESTION_MAX_CHARS + 100) });
	const shown = questions.questions[0];
	assert.strictEqual(shown.question.length, QUESTION_MAX_CHARS);
	assert.ok(shown.question.endsWith('…'));
	assert.strictEqual(shown.shortened, true);
	assert.match(out.text, /^\(Your question was shortened to 500 characters for the user\.\)\nThe user answered: ok$/);
});

test('suggestions are limited to 5, each cut at 80 characters, and blank ones are dropped', async () => {
	const questions = new FakeQuestions(['x']);
	await ask(questions, { question: 'Pick', options: ['a', ' ', 'b', 'c', 'd', 'e', 'f', 'g', 'z'.repeat(200)] });
	assert.deepStrictEqual(questions.questions[0].options, ['a', 'b', 'c', 'd', 'e']);
	const many = new FakeQuestions(['x']);
	await ask(many, { question: 'Pick', options: ['1', '2', '3', '4', '5', 'y'.repeat(200)] });
	assert.strictEqual(many.questions[0].options.length, OPTIONS_MAX);
	const long = new FakeQuestions(['x']);
	await ask(long, { question: 'Pick', options: ['y'.repeat(200)] });
	assert.strictEqual(long.questions[0].options[0].length, OPTION_MAX_CHARS);
	assert.ok(long.questions[0].options[0].endsWith('…'));
});

test('an answer longer than the limit is cut and the assistant is told', async () => {
	const out = await ask(new FakeQuestions(['a'.repeat(ANSWER_MAX_CHARS + 500)]), { question: 'Say more' });
	assert.ok(out.text.startsWith(`The user answered: ${'a'.repeat(ANSWER_MAX_CHARS)}\n`));
	assert.ok(out.text.endsWith(`[The answer was cut at ${ANSWER_MAX_CHARS} characters.]`));
	assert.ok(!out.text.includes('a'.repeat(ANSWER_MAX_CHARS + 1)));
});

test('an empty question, or input that is not valid, fails without asking the user', async () => {
	for (const input of [{}, { question: '' }, { question: '   ' }, { question: 5 }, { question: 'ok', options: 'staging' }, { question: 'ok', options: ['a', 3] }, undefined, 'text']) {
		const questions = new FakeQuestions([]);
		const out = await ask(questions, input);
		assert.strictEqual(out.ok, false);
		assert.match(out.text, /^Invalid input for ask_user: /);
		assert.deepStrictEqual(questions.questions, [], JSON.stringify(input));
	}
});

test('the card summary is short and says it is a question', () => {
	const prepared = (question: string) => prepareCall(new ToolRegistry([createAskUserTool(new FakeQuestions([]))]), { id: 'c', name: 'ask_user', input: { question } });
	assert.strictEqual(prepared('Which environment?').summary, 'Ask: Which environment?');
	const long = prepared('w'.repeat(200)).summary;
	assert.ok(long.startsWith('Ask: ') && long.length <= 70 && long.endsWith('…'));
});

test('cancelling while the question waits ends the call as cancelled at once', async () => {
	const controller = new AbortController();
	const running = ask(new FakeQuestions(['never']), { question: 'Which?' }, controller.signal);
	setTimeout(() => controller.abort(), 10);
	const out = await Promise.race([running, new Promise<string>((resolve) => setTimeout(() => resolve('HUNG'), 500))]);
	assert.deepStrictEqual(out, { ok: false, text: 'Cancelled.', code: 'cancelled' });
});

test('in a turn, the answer reaches the assistant and the turn continues; declining continues too', async () => {
	const user: HistoryMessage = { id: 'u', role: 'user', content: 'Check it' };
	for (const [scripted, expected] of [['staging', 'The user answered: staging'], [null, 'The user chose not to answer.']] as const) {
		const provider = new FakeProvider([[{ toolCall: { name: 'ask_user', input: { question: 'Which?' } } }], [{ text: 'Thanks.' }]]);
		const events = new CollectingEventSink();
		const result = await runChatTurn({
			provider,
			model: 'm',
			messages: [user],
			events,
			signal: new AbortController().signal,
			tools: new ToolRegistry([createAskUserTool(new FakeQuestions([scripted]))]),
		});
		assert.strictEqual(result.outcome, 'completed');
		const tool = provider.requests[1].messages.find((m) => m.role === 'tool');
		assert.ok(tool && tool.role === 'tool' && tool.content === expected);
		assert.strictEqual(toolHistoryProblem([user, ...result.newMessages]), undefined);
	}
});

test('the tool has no risk to the workspace, a description that forbids asking for secrets, and a question is required', () => {
	const tool = createAskUserTool(new FakeQuestions([]));
	assert.strictEqual(tool.risk, 'none');
	assert.match(tool.description, /Never ask for passwords, tokens, API keys, or other secrets/);
	assert.deepStrictEqual((tool.inputSchema as { required: string[] }).required, ['question']);
});
