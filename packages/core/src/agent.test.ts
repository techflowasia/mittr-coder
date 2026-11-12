import * as assert from 'node:assert';
import { test } from 'node:test';
import { runChatTurn } from './agent';
import { CollectingEventSink, FakeProvider, type FakeStep } from './testing';

function counter(): () => string {
	let n = 0;
	return () => `id${++n}`;
}

async function run(steps: FakeStep[], opts: { signal?: AbortSignal; system?: string } = {}) {
	const provider = new FakeProvider(steps);
	const events = new CollectingEventSink();
	const result = await runChatTurn({
		provider,
		model: 'm1',
		system: opts.system,
		messages: [{ id: 'u1', role: 'user', content: 'Hi' }],
		events,
		signal: opts.signal ?? new AbortController().signal,
		newId: counter(),
	});
	return { provider, events, result };
}

test('streams deltas, then the full message, then done(completed)', async () => {
	const { events, result } = await run([{ text: 'Hel' }, { text: 'lo' }]);
	assert.deepStrictEqual(events.events, [
		{ type: 'message_delta', messageId: 'id1', text: 'Hel' },
		{ type: 'message_delta', messageId: 'id1', text: 'lo' },
		{ type: 'message_done', message: { id: 'id1', role: 'assistant', content: 'Hello' } },
		{ type: 'done', reason: 'completed' },
	]);
	assert.strictEqual(result.outcome, 'completed');
});

test('empty reply still completes with an empty message', async () => {
	const { events } = await run([]);
	assert.deepStrictEqual(events.events, [
		{ type: 'message_done', message: { id: 'id1', role: 'assistant', content: '' } },
		{ type: 'done', reason: 'completed' },
	]);
});

test('passes system prompt and model through', async () => {
	const { provider } = await run([{ text: 'x' }], { system: 'Be brief' });
	assert.strictEqual(provider.requests[0].system, 'Be brief');
	assert.strictEqual(provider.requests[0].model, 'm1');
});

test('adds no system prompt when none is supplied', async () => {
	const { provider } = await run([{ text: 'x' }]);
	assert.strictEqual('system' in provider.requests[0], false);
	assert.strictEqual(provider.requests[0].system, undefined);
});

/** Sink that aborts as soon as the first text delta is delivered. */
function abortOnFirstDelta(controller: AbortController, sink: CollectingEventSink) {
	return {
		emit(event: Parameters<CollectingEventSink['emit']>[0]) {
			sink.emit(event);
			if (event.type === 'message_delta') {
				controller.abort();
			}
		},
	};
}

test('cancel mid-reply keeps the partial text, emits done(cancelled) and no error', async () => {
	const controller = new AbortController();
	const sink = new CollectingEventSink();
	const result = await runChatTurn({
		provider: new FakeProvider([{ text: 'Hel' }, { text: 'lo' }]),
		model: 'm1',
		messages: [{ id: 'u1', role: 'user', content: 'Hi' }],
		events: abortOnFirstDelta(controller, sink),
		signal: controller.signal,
		newId: counter(),
	});
	assert.deepStrictEqual(sink.events, [
		{ type: 'message_delta', messageId: 'id1', text: 'Hel' },
		{ type: 'message_done', message: { id: 'id1', role: 'assistant', content: 'Hel' } },
		{ type: 'done', reason: 'cancelled' },
	]);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.strictEqual(result.text, 'Hel');
});

test('cancel while waiting (before any text) emits only done(cancelled)', async () => {
	const controller = new AbortController();
	setTimeout(() => controller.abort(), 5);
	const { events, result } = await run([{ waitForAbort: true }], { signal: controller.signal });
	assert.deepStrictEqual(events.events, [{ type: 'done', reason: 'cancelled' }]);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.strictEqual(result.text, '');
});

test('an already-aborted signal cancels without any text', async () => {
	const controller = new AbortController();
	controller.abort();
	const { events } = await run([{ text: 'never' }], { signal: controller.signal });
	assert.deepStrictEqual(events.events, [{ type: 'done', reason: 'cancelled' }]);
});

test('failure before any text emits error then done(error)', async () => {
	const { events, result } = await run([{ error: new Error('boom') }]);
	assert.deepStrictEqual(events.events, [
		{ type: 'error', message: 'boom' },
		{ type: 'done', reason: 'error' },
	]);
	assert.strictEqual(result.outcome, 'error');
	assert.strictEqual(result.text, '');
});

test('failure after partial text emits error then done(error) and reports the partial text', async () => {
	const { events, result } = await run([{ text: 'Hel' }, { error: new Error('boom') }]);
	assert.deepStrictEqual(events.types(), ['message_delta', 'error', 'done:error']);
	assert.strictEqual(result.text, 'Hel');
});

test('the error event carries exactly the error message, nothing added by the loop', async () => {
	const secretLikeMessage = 'Anthropic request failed (HTTP 401): invalid x-api-key';
	const { events } = await run([{ error: new Error(secretLikeMessage) }]);
	assert.deepStrictEqual(events.events[0], { type: 'error', message: secretLikeMessage });
});

test('non-Error throws are reported as text', async () => {
	const { events } = await run([{ error: 'plain string' as unknown as Error }]);
	assert.deepStrictEqual(events.events[0], { type: 'error', message: 'plain string' });
});
