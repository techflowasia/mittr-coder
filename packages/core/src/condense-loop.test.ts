import * as assert from 'node:assert';
import { test } from 'node:test';
import type { AgentEvent, HistoryMessage } from '@mittr/protocol';
import { runChatTurn } from './agent';
import { SUMMARY_ACK, SUMMARY_MARKER, resultNote } from './condense';
import { ChatSession } from './session';
import { CollectingEventSink, FakeProvider, toolHistoryProblem } from './testing';
import { ToolRegistry, type Tool } from './tools';

const user = (id: string, content: string): HistoryMessage => ({ id, role: 'user', content });
const assistant = (id: string, content: string, toolCalls?: Array<{ id: string; name: string; input: unknown }>): HistoryMessage => ({ id, role: 'assistant', content, ...(toolCalls ? { toolCalls } : {}) });
const result = (id: string, callId: string, content: string): HistoryMessage => ({ id, role: 'tool', callId, ok: true, content });
const turn = (n: number, size: number): HistoryMessage[] => [user(`u${n}`, `question ${n}`), assistant(`a${n}`, '', [{ id: `k${n}`, name: 'big', input: {} }]), result(`r${n}`, `k${n}`, 'x'.repeat(size)), assistant(`b${n}`, `answer ${n}`)];
const talk = (n: number, size: number): HistoryMessage[] => [user(`u${n}`, `question ${n} ${'w'.repeat(size)}`), assistant(`b${n}`, `answer ${n} ${'v'.repeat(size)}`)];

/** A tool that returns a large text, so a turn can grow the conversation. */
const bigTool = (size: number): Tool => ({
	name: 'big',
	description: 'Returns a lot of text',
	inputSchema: { type: 'object' },
	risk: 'read',
	prepare: () => ({ ok: true, invocation: { summary: 'Big', run: async () => ({ ok: true, text: 'y'.repeat(size) }) } }),
});

const WINDOW = 10_000;
const condensedEvents = (sink: CollectingEventSink) => sink.events.filter((e): e is Extract<AgentEvent, { type: 'context_condensed' }> => e.type === 'context_condensed');

async function run(provider: FakeProvider, messages: HistoryMessage[], options: { contextWindow?: number; signal?: AbortSignal; tools?: ToolRegistry } = {}) {
	const events = new CollectingEventSink();
	const outcome = await runChatTurn({ provider, model: 'm', messages, events, signal: options.signal ?? new AbortController().signal, ...(options.contextWindow === undefined ? {} : { contextWindow: options.contextWindow }), ...(options.tools ? { tools: options.tools } : {}) });
	return { events, outcome };
}

test('without a window nothing is measured, no extra request is made, and the result has no rewritten history', async () => {
	const provider = new FakeProvider([[{ text: 'ok' }]]);
	const messages = [...turn(1, 80_000), ...turn(2, 80_000), user('u3', 'now')];
	const { events, outcome } = await run(provider, messages);
	assert.strictEqual(provider.requests.length, 1);
	assert.strictEqual(condensedEvents(events).length, 0);
	assert.strictEqual(outcome.history, undefined);
	assert.strictEqual(provider.requests[0].messages.length, messages.length);
});

test('before the request, old results are shortened, the user is told first, and the request holds the shortened conversation', async () => {
	const provider = new FakeProvider([[{ text: 'ok' }]]);
	const messages = [...turn(1, 12_000), ...turn(2, 12_000), ...turn(3, 12_000), user('u4', 'now')];
	const { events, outcome } = await run(provider, messages, { contextWindow: WINDOW });
	assert.strictEqual(provider.requests.length, 1, 'no summary was needed');
	const [report] = condensedEvents(events).map((e) => e.report);
	assert.deepStrictEqual([report.trimmedResults, report.summarizedMessages, report.window], [2, 0, WINDOW]);
	assert.ok(events.types().indexOf('context_condensed') < events.types().indexOf('message_delta'));
	const sent = provider.requests[0].messages;
	assert.strictEqual(sent[2].content, resultNote(12_000));
	assert.strictEqual(sent[10].content, 'x'.repeat(12_000));
	assert.ok(outcome.history && outcome.history.length === messages.length + 1);
	assert.strictEqual(outcome.history?.[2].content, resultNote(12_000));
	assert.strictEqual(toolHistoryProblem(outcome.history ?? []), undefined);
});

test('a turn that grows the conversation is condensed before the next request, keeping the latest result whole', async () => {
	const provider = new FakeProvider([[{ toolCall: { name: 'big' } }], [{ toolCall: { name: 'big' } }], [{ text: 'done' }]]);
	const tools = new ToolRegistry([bigTool(20_000)]);
	const { events, outcome } = await run(provider, [user('u1', 'go')], { contextWindow: WINDOW, tools });
	assert.strictEqual(outcome.outcome, 'completed');
	assert.strictEqual(provider.requests.length, 3);
	assert.strictEqual(condensedEvents(events).length, 1);
	const third = provider.requests[2].messages.filter((m) => m.role === 'tool');
	assert.strictEqual(third[0].content, resultNote(20_000), 'the first result is old by now');
	assert.strictEqual(third[1].content, 'y'.repeat(20_000), 'the latest round is whole');
	assert.strictEqual(provider.requests[1].messages.some((m) => m.content.startsWith('[Result removed')), false, 'nothing was condensed while it fit');
});

test('when it is still too long, nothing is sent and the turn ends with a plain message', async () => {
	const provider = new FakeProvider([[{ text: 'unused' }]]);
	const { events, outcome } = await run(provider, [user('u1', 'w'.repeat(60_000))], { contextWindow: WINDOW });
	assert.strictEqual(provider.requests.length, 0);
	assert.strictEqual(outcome.outcome, 'error');
	assert.strictEqual(outcome.history, undefined);
	const error = events.events.find((e): e is Extract<AgentEvent, { type: 'error' }> => e.type === 'error');
	assert.match(error?.message ?? '', /too long for the context window \(about \d+ of 10000 tokens\)/);
	assert.match(error?.message ?? '', /Start a new chat, or raise mittrCoder\.contextWindow/);
	assert.deepStrictEqual(events.types().filter((t) => t !== 'message_delta'), ['error', 'done:error']);
});

test('earlier turns are summarized by a request with no tools, and the main request then holds the summary and the latest turn', async () => {
	const provider = new FakeProvider([[{ text: 'Goal: continue the work.' }], [{ text: 'Carrying on.' }]]);
	const messages = [...talk(1, 12_000), ...talk(2, 12_000), user('u3', 'what next?')];
	const { events, outcome } = await run(provider, messages, { contextWindow: WINDOW, tools: new ToolRegistry([bigTool(10)]) });
	assert.strictEqual(provider.requests.length, 2);
	assert.strictEqual('tools' in provider.requests[0], false, 'the summary request offers no tools');
	assert.strictEqual('tools' in provider.requests[1], true, 'the main request does');
	const main = provider.requests[1].messages;
	assert.deepStrictEqual(main.map((m) => m.role), ['user', 'assistant', 'user']);
	assert.ok(main[0].content.startsWith(SUMMARY_MARKER) && main[0].content.includes('Goal: continue the work.'));
	assert.strictEqual(main[1].content, SUMMARY_ACK);
	assert.strictEqual(main[2].content, 'what next?');
	assert.deepStrictEqual(condensedEvents(events)[0].report.summarizedMessages, 4);
	assert.strictEqual(outcome.outcome, 'completed');
});

test('stopping while the summary is written ends the turn as cancelled with no error and no new messages', async () => {
	const provider = new FakeProvider([[{ waitForAbort: true }]]);
	const controller = new AbortController();
	const running = run(provider, [...talk(1, 12_000), ...talk(2, 12_000), user('u3', 'x')], { contextWindow: WINDOW, signal: controller.signal });
	await new Promise((r) => setTimeout(r, 20));
	controller.abort();
	const { events, outcome } = await running;
	assert.strictEqual(outcome.outcome, 'cancelled');
	assert.deepStrictEqual(outcome.newMessages, []);
	assert.strictEqual(events.types().includes('error'), false);
	assert.strictEqual(events.types().at(-1), 'done:cancelled');
	assert.strictEqual(outcome.history, undefined, 'the half-built summary is dropped');
});

function session(provider: FakeProvider, initial: HistoryMessage[], contextWindow: number | null = WINDOW) {
	const events = new CollectingEventSink();
	return { events, session: new ChatSession({ provider, model: 'm', events, initialMessages: initial, tools: new ToolRegistry([bigTool(10)]), ...(contextWindow === null ? {} : { contextWindow }) }) };
}

test('the session keeps the condensed conversation, and a later turn sends it instead of the original', async () => {
	const provider = new FakeProvider([[{ text: 'first reply' }], [{ text: 'second reply' }]]);
	const original = [...turn(1, 12_000), ...turn(2, 12_000), ...turn(3, 12_000)];
	const { session: s } = session(provider, original);
	await s.send('now');
	assert.strictEqual(s.history[2].content, resultNote(12_000));
	assert.strictEqual(s.history.length, original.length + 2);
	assert.strictEqual(toolHistoryProblem(s.history), undefined);
	await s.send('and again');
	const second = provider.requests[1].messages;
	assert.strictEqual(second[2].content, resultNote(12_000), 'the second turn sent the condensed history');
	assert.strictEqual(second[second.length - 1].content, 'and again');
});

test('a turn that fails after condensing keeps the condensing but not the user message', async () => {
	const provider = new FakeProvider([[{ text: 'A summary.' }], [{ error: new Error('provider is down') }]]);
	const { session: s, events } = session(provider, [...talk(1, 12_000), ...talk(2, 12_000)]);
	const outcome = await s.send('please continue');
	assert.strictEqual(outcome.outcome, 'error');
	assert.deepStrictEqual(s.history.map((m) => m.role), ['user', 'assistant']);
	assert.ok(s.history[0].content.startsWith(SUMMARY_MARKER));
	assert.strictEqual(s.history[1].content, SUMMARY_ACK);
	assert.strictEqual(condensedEvents(events).length, 1);
	assert.strictEqual(toolHistoryProblem(s.history), undefined);
});

test('a turn that is too long keeps the shortening that was done and not the user message', async () => {
	const provider = new FakeProvider([[{ error: new Error('summary failed') }]]);
	const original = [...turn(1, 30_000), ...talk(2, 30_000)];
	const { session: s, events } = session(provider, original);
	const outcome = await s.send('now');
	assert.strictEqual(outcome.outcome, 'error');
	assert.strictEqual(s.history.length, original.length, 'the user message of the failed turn is not kept');
	assert.strictEqual(s.history[2].content, resultNote(30_000), 'the shortening was kept');
	assert.strictEqual(condensedEvents(events)[0].report.summaryFailed, true);
});

test('a turn that stops during the summary leaves the history exactly as it was', async () => {
	const provider = new FakeProvider([[{ waitForAbort: true }]]);
	const original = [...talk(1, 12_000), ...talk(2, 12_000)];
	const { session: s } = session(provider, original);
	const controller = new AbortController();
	const sending = s.send('go on', controller.signal);
	await new Promise((r) => setTimeout(r, 20));
	controller.abort();
	await sending;
	assert.deepStrictEqual(s.history, original);
});

test('a session with no window behaves exactly as before: the user message and the reply are appended', async () => {
	const provider = new FakeProvider([[{ text: 'reply' }]]);
	const original = [...turn(1, 80_000)];
	const { session: s } = session(provider, original, null);
	await s.send('hello');
	assert.deepStrictEqual(s.history.slice(0, original.length), original);
	assert.deepStrictEqual(s.history.slice(original.length).map((m) => m.role), ['user', 'assistant']);
});
