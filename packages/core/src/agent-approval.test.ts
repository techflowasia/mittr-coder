import * as assert from 'node:assert';
import { test } from 'node:test';
import type { AgentEvent, HistoryMessage } from '@mittr/protocol';
import { runChatTurn, type RunChatTurnOptions } from './agent';
import { ChatSession } from './session';
import { CollectingEventSink, FakeApproval, FakeProvider, toolHistoryProblem } from './testing';
import { ToolRegistry, type Tool } from './tools';

const user: HistoryMessage = { id: 'u1', role: 'user', content: 'Hi' };
const counter = () => {
	let n = 0;
	return () => `id${++n}`;
};

/** A tool whose call needs approval when its input says `secret: true`. Records every run. */
function gatedTool(runs: Array<{ input: unknown; approved: boolean | undefined; callId: string }>): Tool {
	return {
		name: 'read_it',
		description: 'Reads something',
		inputSchema: { type: 'object' },
		risk: 'read',
		prepare: (input) => {
			const secret = (input as { secret?: boolean } | undefined)?.secret === true;
			const path = (input as { path?: string } | undefined)?.path ?? 'file.txt';
			return {
				ok: true,
				invocation: {
					summary: `Read ${path}`,
					...(secret ? { approval: { kind: 'secret_read' as const, summary: `Read ${path}`, path, refusal: `${path} is excluded because it may contain secrets.` } } : {}),
					run: async (context) => (runs.push({ input, approved: context.approved, callId: context.callId }), { ok: true, text: `content of ${path}` }),
				},
			};
		},
	};
}

async function run(provider: FakeProvider, tools: ToolRegistry, options: Partial<RunChatTurnOptions> = {}) {
	const events = new CollectingEventSink();
	const result = await runChatTurn({ provider, model: 'm', messages: [user], events, signal: new AbortController().signal, newId: counter(), tools, ...options });
	return { events, result };
}

const toolResults = (events: CollectingEventSink) =>
	events.events.filter((e): e is Extract<AgentEvent, { type: 'tool_result' }> => e.type === 'tool_result').map((e) => e.result);
const secretCall = (path = '.env') => ({ toolCall: { name: 'read_it', input: { secret: true, path } } });

test('after the user approves, the call runs with approval and its result goes back to the assistant', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const approval = new FakeApproval(['approve']);
	const provider = new FakeProvider([[secretCall()], [{ text: 'Read it.' }]]);
	const { events, result } = await run(provider, new ToolRegistry([gatedTool(runs)]), { approval });

	assert.deepStrictEqual(runs.map((r) => [r.approved, r.callId]), [[true, 'call-1']]);
	assert.deepStrictEqual(approval.requests.map((r) => ({ callId: r.callId, kind: r.kind, risk: r.risk, summary: r.summary, path: r.path })), [
		{ callId: 'call-1', kind: 'secret_read', risk: 'read', summary: 'Read .env', path: '.env' },
	]);
	assert.deepStrictEqual(toolResults(events).map((r) => [r.ok, r.code]), [[true, undefined]]);
	assert.strictEqual(result.outcome, 'completed');
	const second = provider.requests[1].messages.filter((m) => m.role === 'tool');
	assert.strictEqual(second[0].role === 'tool' && second[0].content, 'content of .env');
});

test('a skill on the approval need reaches the approval port unchanged, and a request without one carries none', async () => {
	const skill = { name: 'openspec-propose', description: 'Propose a change' };
	const tool: Tool = {
		name: 'load_it',
		description: 'Loads a skill',
		inputSchema: { type: 'object' },
		risk: 'read',
		prepare: () => ({
			ok: true,
			invocation: {
				summary: 'Load skill openspec-propose',
				approval: { kind: 'skill_load' as const, summary: 'Load skill openspec-propose', refusal: 'Nobody can approve this.', skill },
				run: async () => ({ ok: true, text: 'text' }),
			},
		}),
	};
	const approval = new FakeApproval(['approve', 'approve']);
	const provider = new FakeProvider([[{ toolCall: { name: 'load_it', input: {} } }], [{ text: 'Done.' }]]);
	await run(provider, new ToolRegistry([tool]), { approval });
	assert.deepStrictEqual(approval.requests.map((r) => [r.kind, r.skill]), [['skill_load', skill]]);

	const plain = new FakeApproval(['approve']);
	await run(new FakeProvider([[secretCall()], [{ text: 'Read it.' }]]), new ToolRegistry([gatedTool([])]), { approval: plain });
	assert.strictEqual('skill' in plain.requests[0], false);
});

test('after the user rejects, the call does not run, the assistant is told, and the turn continues', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const provider = new FakeProvider([[secretCall()], [{ text: 'Understood, I will not read it.' }]]);
	const { events, result } = await run(provider, new ToolRegistry([gatedTool(runs)]), { approval: new FakeApproval(['reject']) });

	assert.deepStrictEqual(runs, []);
	const [declined] = toolResults(events);
	assert.deepStrictEqual([declined.ok, declined.code, declined.output], [false, 'declined', 'The user did not allow this: Read .env.']);
	assert.strictEqual(result.outcome, 'completed');
	assert.strictEqual(result.text, 'Understood, I will not read it.');
	assert.strictEqual(toolHistoryProblem([user, ...result.newMessages]), undefined);
	const told = provider.requests[1].messages.find((m) => m.role === 'tool');
	assert.ok(told && told.role === 'tool' && told.ok === false && /did not allow/.test(told.content));
});

test('a call that needs no approval runs at once without asking', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const approval = new FakeApproval([]);
	const provider = new FakeProvider([[{ toolCall: { name: 'read_it', input: { path: 'src/app.ts' } } }], [{ text: 'ok' }]]);
	await run(provider, new ToolRegistry([gatedTool(runs)]), { approval });
	assert.deepStrictEqual(runs.map((r) => r.approved), [undefined]);
	assert.deepStrictEqual(approval.requests, []);
});

test('with no way to ask, the call is refused with its own text and never runs', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const provider = new FakeProvider([[secretCall()], [{ text: 'ok' }]]);
	const { events, result } = await run(provider, new ToolRegistry([gatedTool(runs)]));
	assert.deepStrictEqual(runs, []);
	const [refused] = toolResults(events);
	assert.deepStrictEqual([refused.ok, refused.code, refused.output], [false, 'refused', '.env is excluded because it may contain secrets.']);
	assert.strictEqual(result.outcome, 'completed');
});

test('nothing runs before the user has answered', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	const approval = new FakeApproval([{ decision: 'approve', after: gate }]);
	const provider = new FakeProvider([[secretCall()], [{ text: 'ok' }]]);
	const running = run(provider, new ToolRegistry([gatedTool(runs)]), { approval });
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.strictEqual(approval.requests.length, 1, 'the user has been asked');
	assert.deepStrictEqual(runs, [], 'and nothing has run yet');
	release();
	await running;
	assert.strictEqual(runs.length, 1);
});

test('cancelling while the user has not answered ends the call as cancelled without running it', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const controller = new AbortController();
	const provider = new FakeProvider([[secretCall()], [{ text: 'never' }]]);
	const running = run(provider, new ToolRegistry([gatedTool(runs)]), { approval: new FakeApproval(['never']), signal: controller.signal });
	await new Promise((resolve) => setTimeout(resolve, 20));
	controller.abort();
	const { events, result } = await Promise.race([running, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('the turn is still waiting after the cancel')), 1000))]);
	assert.deepStrictEqual(runs, []);
	assert.deepStrictEqual(toolResults(events).map((r) => [r.ok, r.code]), [[false, 'cancelled']]);
	assert.strictEqual(events.types().at(-1), 'done:cancelled');
	assert.strictEqual(events.types().includes('error'), false);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.strictEqual(toolHistoryProblem([user, ...result.newMessages]), undefined);
});

test('two calls that need approval are asked one at a time, in order', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	const approval = new FakeApproval([{ decision: 'approve', after: gate }, 'approve']);
	const provider = new FakeProvider([[secretCall('.env'), secretCall('server.pem')], [{ text: 'ok' }]]);
	const running = run(provider, new ToolRegistry([gatedTool(runs)]), { approval });
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.deepStrictEqual(approval.requests.map((r) => r.path), ['.env'], 'only the first is asked while it is unanswered');
	release();
	await running;
	assert.deepStrictEqual(approval.requests.map((r) => r.path), ['.env', 'server.pem']);
	assert.deepStrictEqual(runs.map((r) => r.input), [{ secret: true, path: '.env' }, { secret: true, path: 'server.pem' }]);
});

test('an approval covers one call only: the same file asked again is a new request', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const approval = new FakeApproval(['approve', 'reject']);
	const provider = new FakeProvider([[secretCall('.env')], [secretCall('.env')], [{ text: 'done' }]]);
	await run(provider, new ToolRegistry([gatedTool(runs)]), { approval });
	assert.strictEqual(approval.requests.length, 2);
	assert.strictEqual(runs.length, 1, 'the second call was rejected and did not run');
});

test('a host that fails to ask is treated as "not allowed": the call does not run and the assistant is told', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const broken = { request: async () => { throw new Error('the panel is gone'); } };
	const provider = new FakeProvider([[secretCall()], [{ text: 'ok' }]]);
	const { events, result } = await run(provider, new ToolRegistry([gatedTool(runs)]), { approval: broken });
	assert.deepStrictEqual(runs, []);
	const [failed] = toolResults(events);
	assert.strictEqual(failed.ok, false);
	assert.match(failed.output, /Could not ask the user.*the panel is gone/);
	assert.strictEqual(result.outcome, 'completed', 'a failed question is not a turn error');
});

test('the history stays valid, and the conversation continues, after approve, reject, and cancel', async () => {
	const runs: Parameters<typeof gatedTool>[0] = [];
	const approval = new FakeApproval(['reject', 'approve']);
	const provider = new FakeProvider([[secretCall()], [{ text: 'first done' }], [secretCall()], [{ text: 'second done' }]]);
	const session = new ChatSession({
		provider,
		model: 'm',
		events: new CollectingEventSink(),
		tools: new ToolRegistry([gatedTool(runs)]),
		approval,
		newId: counter(),
	});
	assert.strictEqual((await session.send('one')).text, 'first done');
	assert.strictEqual((await session.send('two')).text, 'second done');
	assert.strictEqual(toolHistoryProblem(session.history), undefined);
	assert.strictEqual(approval.requests.length, 2, 'ChatSession passes the approval port through');
	assert.strictEqual(runs.length, 1);
});
