import * as assert from 'node:assert';
import { test } from 'node:test';
import { ChatSession } from './session';
import { CollectingEventSink, FakeProvider, type FakeStep } from './testing';

function counter(): () => string {
	let n = 0;
	return () => `id${++n}`;
}

function session(steps: FakeStep[], extra: { system?: string } = {}) {
	const provider = new FakeProvider(steps);
	const events = new CollectingEventSink();
	const s = new ChatSession({ provider, model: 'm1', system: extra.system, events, newId: counter() });
	return { s, provider, events };
}

test('completed turn appends user and assistant messages', async () => {
	const { s } = session([{ text: 'Hello' }]);
	await s.send('Hi');
	assert.deepStrictEqual(
		s.history.map((m) => [m.role, m.content]),
		[
			['user', 'Hi'],
			['assistant', 'Hello'],
		]
	);
});

test('second turn sends the first turn in order', async () => {
	// One provider script per turn: reuse the same session with a provider that answers twice.
	const provider = new FakeProvider([{ text: 'Hello' }]);
	const events = new CollectingEventSink();
	const s = new ChatSession({ provider, model: 'm1', events, newId: counter() });
	await s.send('Hi');
	await s.send('Who are you?');
	assert.deepStrictEqual(
		provider.requests[1].messages.map((m) => m.content),
		['Hi', 'Hello', 'Who are you?']
	);
});

test('history is a copy: mutating it does not change the session', async () => {
	const { s } = session([{ text: 'Hello' }]);
	await s.send('Hi');
	s.history[0].content = 'tampered';
	s.history.pop();
	assert.strictEqual(s.history.length, 2);
	assert.strictEqual(s.history[0].content, 'Hi');
});

test('cancel with partial text keeps user and partial assistant', async () => {
	const controller = new AbortController();
	const provider = new FakeProvider([{ text: 'Hel' }, { waitForAbort: true }]);
	const sink = new CollectingEventSink();
	const events = {
		emit(e: Parameters<CollectingEventSink['emit']>[0]) {
			sink.emit(e);
			if (e.type === 'message_delta') {
				controller.abort();
			}
		},
	};
	const s = new ChatSession({ provider, model: 'm1', events, newId: counter() });
	const result = await s.send('Hi', controller.signal);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.deepStrictEqual(
		s.history.map((m) => [m.role, m.content]),
		[
			['user', 'Hi'],
			['assistant', 'Hel'],
		]
	);
});

test('cancel before any text rolls the user message back', async () => {
	const controller = new AbortController();
	controller.abort();
	const { s, events } = session([{ text: 'never' }]);
	await s.send('Hi', controller.signal);
	assert.deepStrictEqual(s.history, []);
	assert.deepStrictEqual(events.types(), ['done:cancelled']);
});

test('failure after partial text keeps user and partial assistant', async () => {
	const { s, events } = session([{ text: 'Hel' }, { error: new Error('boom') }]);
	const result = await s.send('Hi');
	assert.strictEqual(result.outcome, 'error');
	assert.deepStrictEqual(
		s.history.map((m) => [m.role, m.content]),
		[
			['user', 'Hi'],
			['assistant', 'Hel'],
		]
	);
	assert.deepStrictEqual(events.types(), ['message_delta', 'error', 'done:error']);
});

test('failure before any text rolls the user message back', async () => {
	const { s } = session([{ error: new Error('boom') }]);
	await s.send('Hi');
	assert.deepStrictEqual(s.history, []);
});

test('an empty reply completes but is not added to the history', async () => {
	const { s, events } = session([]);
	const result = await s.send('Hi');
	assert.strictEqual(result.outcome, 'completed');
	assert.deepStrictEqual(events.types(), ['message_done', 'done:completed']);
	assert.deepStrictEqual(s.history, []);
});

test('overlapping send is rejected and leaves the running turn and history alone', async () => {
	let release!: () => void;
	const pause = new Promise<void>((resolve) => (release = resolve));
	const { s, events } = session([{ text: 'Hel' }, { pause }, { text: 'lo' }]);
	const first = s.send('Hi');
	await assert.rejects(() => s.send('Again'), /already running/);
	assert.strictEqual(s.history.length, 0); // first turn has not completed yet
	release();
	const result = await first;
	assert.strictEqual(result.outcome, 'completed');
	assert.deepStrictEqual(
		s.history.map((m) => m.content),
		['Hi', 'Hello']
	);
	assert.strictEqual(events.types().filter((t) => t === 'done:completed').length, 1);
});

test('a new turn can run after a previous one finished or failed', async () => {
	const { s } = session([{ error: new Error('boom') }]);
	await s.send('Hi');
	await s.send('Hi again'); // would throw "already running" if the flag leaked
});

test('host independence: runs with only a fake provider and an event collector', async () => {
	const { s, events } = session([{ text: 'ok' }], { system: 'Be brief' });
	await s.send('Hi');
	assert.deepStrictEqual(events.types(), ['message_delta', 'message_done', 'done:completed']);
});

test('session created from existing messages sends them as earlier turns', async () => {
	const provider = new FakeProvider([{ text: 'I am Mittr' }]);
	const s = new ChatSession({
		provider,
		model: 'm1',
		events: new CollectingEventSink(),
		newId: counter(),
		initialMessages: [
			{ id: 'a', role: 'user', content: 'Hi' },
			{ id: 'b', role: 'assistant', content: 'Hello' },
		],
	});
	await s.send('Who are you?');
	assert.deepStrictEqual(
		provider.requests[0].messages.map((m) => m.content),
		['Hi', 'Hello', 'Who are you?']
	);
	assert.deepStrictEqual(
		s.history.map((m) => m.content),
		['Hi', 'Hello', 'Who are you?', 'I am Mittr']
	);
});

test('mutating the initial messages array afterwards does not change the session', () => {
	const initial = [{ id: 'a', role: 'user' as const, content: 'Hi' }];
	const s = new ChatSession({
		provider: new FakeProvider([]),
		model: 'm1',
		events: new CollectingEventSink(),
		initialMessages: initial,
	});
	initial[0].content = 'tampered';
	initial.push({ id: 'z', role: 'user', content: 'extra' });
	assert.deepStrictEqual(
		s.history.map((m) => m.content),
		['Hi']
	);
});
