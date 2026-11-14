import * as assert from 'node:assert';
import { test } from 'node:test';
import type { HistoryMessage } from '@mittr/protocol';
import { ChatSession } from './session';
import { CollectingEventSink, FakeFileSystem, FakeProvider, toolHistoryProblem } from './testing';
import { createReadTools, ToolRegistry } from './tools';

const counter = () => {
	let n = 0;
	return () => `id${++n}`;
};
const roles = (messages: HistoryMessage[]) => messages.map((m) => m.role);
const fileTools = () => new ToolRegistry(createReadTools(new FakeFileSystem({ files: { 'a.ts': 'x' } })));

function session(provider: FakeProvider, extra: Partial<ConstructorParameters<typeof ChatSession>[0]> = {}) {
	return new ChatSession({ provider, model: 'm', events: new CollectingEventSink(), tools: fileTools(), newId: counter(), ...extra });
}

test('a follow-up carries the earlier tool call, its result, and the answer, in order', async () => {
	const provider = new FakeProvider([[{ toolCall: { name: 'list_files' } }], [{ text: 'One file.' }], [{ text: 'Yes.' }]]);
	const s = session(provider);
	await s.send('What is here?');
	assert.deepStrictEqual(roles(s.history), ['user', 'assistant', 'tool', 'assistant'], 'an assistant message that only asked for a tool is kept');
	await s.send('Sure?');
	const followUp = provider.requests[2].messages;
	assert.deepStrictEqual(roles(followUp), ['user', 'assistant', 'tool', 'assistant', 'user']);
	const asked = followUp[1];
	assert.ok(asked.role === 'assistant' && asked.toolCalls?.[0].name === 'list_files');
	const result = followUp[2];
	assert.ok(result.role === 'tool' && result.callId === asked.toolCalls?.[0].id && result.ok);
	assert.strictEqual(toolHistoryProblem(s.history), undefined);
});

test('every call has a result at every point: after a completed turn, a failed one, a cancelled one, and a limited one', async () => {
	const check = (s: ChatSession) => assert.strictEqual(toolHistoryProblem(s.history), undefined);

	const completed = session(new FakeProvider([[{ toolCall: { name: 'list_files' } }], [{ text: 'ok' }]]));
	await completed.send('a');
	check(completed);

	const failed = session(new FakeProvider([[{ toolCall: { name: 'list_files' } }], [{ error: new Error('down') }]]));
	await failed.send('a');
	check(failed);

	const controller = new AbortController();
	const cancelled = session(new FakeProvider([[{ toolCall: { name: 'list_files' } }], [{ waitForAbort: true }]]));
	const original = cancelled['options'].provider.stream.bind(cancelled['options'].provider);
	cancelled['options'].provider.stream = (request, signal) => {
		if ((cancelled['options'].provider as FakeProvider).requests.length === 1) {
			setTimeout(() => controller.abort(), 0);
		}
		return original(request, signal);
	};
	await cancelled.send('a', controller.signal);
	check(cancelled);

	const limited = session(new FakeProvider([{ toolCall: { name: 'list_files' } }]), { maxSteps: 2 });
	await limited.send('a');
	check(limited);
});

test('a provider failure after tools ran keeps the user message, the call, and its result', async () => {
	const provider = new FakeProvider([[{ toolCall: { name: 'list_files' } }], [{ error: new Error('provider down') }], [{ text: 'Recovered' }]]);
	const s = session(provider);
	const result = await s.send('List');
	assert.strictEqual(result.outcome, 'error');
	assert.deepStrictEqual(roles(s.history), ['user', 'assistant', 'tool']);
	assert.strictEqual((await s.send('Again')).text, 'Recovered');
});

test('a failure before anything completed rolls the user message back, as before', async () => {
	const s = session(new FakeProvider([{ error: new Error('down') }]));
	await s.send('Hi');
	assert.deepStrictEqual(s.history, []);
});

test('after the step limit a new message starts a new turn with its own step count and the earlier calls as context', async () => {
	const provider = new FakeProvider([{ toolCall: { name: 'list_files' } }]);
	const s = session(provider, { maxSteps: 1 });
	const first = await s.send('One');
	assert.strictEqual(first.outcome, 'step_limit');
	assert.deepStrictEqual(roles(s.history), ['user', 'assistant', 'tool']);

	const second = await s.send('Continue');
	assert.strictEqual(second.outcome, 'step_limit');
	assert.strictEqual(provider.requests.length, 2, 'one request per turn: each turn counts its own steps');
	assert.deepStrictEqual(roles(provider.requests[1].messages), ['user', 'assistant', 'tool', 'user']);
	assert.deepStrictEqual(roles(s.history), ['user', 'assistant', 'tool', 'user', 'assistant', 'tool']);
});

test('a session with no tools still behaves as a text-only chat', async () => {
	const provider = new FakeProvider([{ text: 'Hello' }]);
	const s = new ChatSession({ provider, model: 'm', events: new CollectingEventSink(), newId: counter() });
	await s.send('Hi');
	assert.deepStrictEqual(s.history.map((m) => [m.role, m.role === 'tool' ? '' : m.content]), [['user', 'Hi'], ['assistant', 'Hello']]);
	assert.strictEqual('tools' in provider.requests[0], false);
});

test('the history is copied in and out: changing a copy, including its tool calls, never changes the session', async () => {
	const initial: HistoryMessage[] = [
		{ id: 'a', role: 'user', content: 'Go' },
		{ id: 'b', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'list_files', input: {} }] },
		{ id: 'c', role: 'tool', callId: 'c1', ok: true, content: 'x' },
	];
	const s = session(new FakeProvider([{ text: 'ok' }]), { initialMessages: initial });
	const assistant = initial[1];
	if (assistant.role === 'assistant' && assistant.toolCalls) {
		assistant.toolCalls[0].name = 'hacked';
	}
	const copy = s.history;
	const copiedAssistant = copy[1];
	if (copiedAssistant.role === 'assistant' && copiedAssistant.toolCalls) {
		copiedAssistant.toolCalls[0].name = 'hacked too';
	}
	const again = s.history[1];
	assert.ok(again.role === 'assistant' && again.toolCalls?.[0].name === 'list_files');
});

test('a conversation seeded with tool calls and results can be continued', async () => {
	const initial: HistoryMessage[] = [
		{ id: 'a', role: 'user', content: 'Go' },
		{ id: 'b', role: 'assistant', content: 'Looking', toolCalls: [{ id: 'c1', name: 'list_files', input: {} }] },
		{ id: 'c', role: 'tool', callId: 'c1', ok: true, content: 'x' },
		{ id: 'd', role: 'assistant', content: 'Found x' },
	];
	const provider = new FakeProvider([{ text: 'Glad to help' }]);
	const s = session(provider, { initialMessages: initial });
	const result = await s.send('Thanks');
	assert.strictEqual(result.outcome, 'completed');
	assert.deepStrictEqual(roles(provider.requests[0].messages), ['user', 'assistant', 'tool', 'assistant', 'user']);
});
