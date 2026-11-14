import * as assert from 'node:assert';
import { test } from 'node:test';
import type { AgentEvent } from '@mittr/protocol';
import { ChatSession } from './session';
import { CollectingEventSink, FakeFileSystem, FakeProvider, toolHistoryProblem } from './testing';
import { createReadTools, ToolRegistry, type Tool, type ToolContext, type ToolOutput } from './tools';

function makeTool(name: string, run: (context: ToolContext) => Promise<ToolOutput>): Tool {
	return {
		name,
		description: `${name} tool`,
		inputSchema: { type: 'object' },
		risk: 'read',
		prepare: () => ({ ok: true, invocation: { summary: `Run ${name}`, run } }),
	};
}

/** A tool that runs until the caller cancels, and says when it has started. */
function waitingTool(name: string, started: () => void): Tool {
	return makeTool(name, ({ signal }) => {
		started();
		return new Promise<ToolOutput>((resolve) => {
			signal.addEventListener('abort', () => resolve({ ok: false, text: 'stopped half way' }), { once: true });
		});
	});
}

const counter = () => {
	let n = 0;
	return () => `id${++n}`;
};
const toolResults = (events: CollectingEventSink) =>
	events.events.filter((e): e is Extract<AgentEvent, { type: 'tool_result' }> => e.type === 'tool_result').map((e) => e.result);

test('cancelling while a tool runs stops it, records a cancelled result, ends cancelled with no error, and the next message works', async () => {
	const controller = new AbortController();
	const events = new CollectingEventSink();
	const provider = new FakeProvider([[{ toolCall: { name: 'slow' } }], [{ text: 'Later answer' }]]);
	const tools = new ToolRegistry([waitingTool('slow', () => setTimeout(() => controller.abort(), 0))]);
	const session = new ChatSession({ provider, model: 'm', events, tools, newId: counter() });

	const first = await session.send('Search it', controller.signal);
	assert.strictEqual(first.outcome, 'cancelled');
	assert.deepStrictEqual(events.types(), ['tool_call', 'tool_result', 'done:cancelled']);
	assert.deepStrictEqual(toolResults(events).map((r) => [r.ok, r.code, r.output]), [[false, 'cancelled', 'Cancelled.']]);
	assert.strictEqual(toolHistoryProblem(session.history), undefined);
	assert.deepStrictEqual(session.history.map((m) => m.role), ['user', 'assistant', 'tool']);

	// The provider rejects a history with an unanswered call, so success here proves the history is valid.
	const second = await session.send('Try again');
	assert.strictEqual(second.outcome, 'completed');
	assert.strictEqual(second.text, 'Later answer');
});

test('cancelling between two requested tools records the second as cancelled without running it', async () => {
	const controller = new AbortController();
	const events = new CollectingEventSink();
	let secondRan = false;
	const first = makeTool('first', async () => {
		controller.abort();
		return { ok: true, text: 'first finished' };
	});
	const second = makeTool('second', async () => {
		secondRan = true;
		return { ok: true, text: 'should not run' };
	});
	const provider = new FakeProvider([[{ toolCall: { name: 'first' } }, { toolCall: { name: 'second' } }], [{ text: 'ok' }]]);
	const session = new ChatSession({ provider, model: 'm', events, tools: new ToolRegistry([first, second]), newId: counter() });

	const result = await session.send('Go', controller.signal);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.strictEqual(secondRan, false);
	assert.deepStrictEqual(events.types(), ['tool_call', 'tool_result', 'tool_call', 'tool_result', 'done:cancelled']);
	assert.deepStrictEqual(toolResults(events).map((r) => [r.ok, r.code]), [[true, undefined], [false, 'cancelled']]);
	assert.strictEqual(toolHistoryProblem(session.history), undefined);
	assert.strictEqual((await session.send('Next')).outcome, 'completed');
});

test('cancelling while waiting for the provider keeps earlier tool calls and their results, and adds nothing', async () => {
	const controller = new AbortController();
	const events = new CollectingEventSink();
	const files = new FakeFileSystem({ files: { 'a.ts': 'x' } });
	const provider = new FakeProvider([[{ toolCall: { name: 'list_files' } }], [{ waitForAbort: true }], [{ text: 'Fine' }]]);
	const session = new ChatSession({ provider, model: 'm', events, tools: new ToolRegistry(createReadTools(files)), newId: counter() });
	// Cancel as soon as the second request is made.
	const original = provider.stream.bind(provider);
	provider.stream = (request, signal) => {
		if (provider.requests.length === 1) {
			setTimeout(() => controller.abort(), 0);
		}
		return original(request, signal);
	};

	const result = await session.send('List it', controller.signal);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.strictEqual(events.types().at(-1), 'done:cancelled');
	assert.strictEqual(events.types().includes('error'), false);
	assert.deepStrictEqual(session.history.map((m) => m.role), ['user', 'assistant', 'tool'], 'earlier steps stay, nothing new was added');
	assert.strictEqual(toolHistoryProblem(session.history), undefined);
	assert.strictEqual((await session.send('Again')).text, 'Fine');
});

test('cancelling before the turn starts any tool leaves the history as it was', async () => {
	const controller = new AbortController();
	controller.abort();
	const events = new CollectingEventSink();
	const provider = new FakeProvider([{ text: 'never' }]);
	const session = new ChatSession({ provider, model: 'm', events, tools: new ToolRegistry([makeTool('t', async () => ({ ok: true, text: '' }))]), newId: counter() });
	const result = await session.send('Hi', controller.signal);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.deepStrictEqual(session.history, []);
	assert.deepStrictEqual(events.types(), ['done:cancelled']);
});
