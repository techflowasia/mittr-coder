import * as assert from 'node:assert';
import { test } from 'node:test';
import type { AgentEvent, HistoryMessage } from '@mittr/protocol';
import { runChatTurn } from './agent';
import { CollectingEventSink, FakeApproval, FakeProvider, toolHistoryProblem } from './testing';
import { ToolRegistry, type ReviewResult, type Tool } from './tools';

const user: HistoryMessage = { id: 'u1', role: 'user', content: 'Hi' };

interface Probe {
	reviews: number;
	runs: Array<boolean | undefined>;
	state: string;
}

/** A tool that changes something: its review looks at `probe.state` when it runs, not when the call was prepared. */
function changeTool(probe: Probe, review: (probe: Probe) => Promise<ReviewResult> | ReviewResult): Tool {
	return {
		name: 'change_it',
		description: 'Changes something',
		inputSchema: { type: 'object' },
		risk: 'write',
		prepare: () => ({
			ok: true,
			invocation: {
				summary: 'Change it',
				approval: { kind: 'edit_file', summary: 'Edit a.ts', path: 'a.ts', refusal: 'Nobody can approve this, so a.ts was not edited.' },
				review: async () => {
					probe.reviews++;
					return review(probe);
				},
				run: async (context) => (probe.runs.push(context.approved), { ok: true, text: 'changed' }),
			},
		}),
	};
}

const shownRequest: ReviewResult = {
	ok: true,
	approval: {
		kind: 'edit_file',
		summary: 'Edit a.ts',
		path: 'a.ts',
		refusal: 'Not approved.',
		change: 'edit',
		diff: { lines: [{ kind: 'remove', text: 'a' }, { kind: 'add', text: 'b' }], added: 1, removed: 1, omitted: 0 },
	},
};

async function go(tool: Tool, options: { approval?: FakeApproval; signal?: AbortSignal } = {}) {
	const events = new CollectingEventSink();
	const provider = new FakeProvider([[{ toolCall: { name: 'change_it', input: {} } }], [{ text: 'done' }]]);
	const result = await runChatTurn({ provider, model: 'm', messages: [user], events, signal: options.signal ?? new AbortController().signal, tools: new ToolRegistry([tool]), ...(options.approval ? { approval: options.approval } : {}) });
	const results = events.events.filter((e): e is Extract<AgentEvent, { type: 'tool_result' }> => e.type === 'tool_result').map((e) => e.result);
	return { events, result, results, provider };
}

test('a failed check ends the call with its failure, asks nothing, and runs nothing', async () => {
	const probe: Probe = { reviews: 0, runs: [], state: '' };
	const approval = new FakeApproval([]);
	const { results, result, provider } = await go(changeTool(probe, () => ({ ok: false, output: { ok: false, text: 'The text was not found.' } })), { approval });
	assert.deepStrictEqual(approval.requests, []);
	assert.deepStrictEqual(probe.runs, []);
	assert.deepStrictEqual(results.map((r) => [r.ok, r.output]), [[false, 'The text was not found.']]);
	assert.strictEqual(result.outcome, 'completed');
	assert.strictEqual(toolHistoryProblem([user, ...result.newMessages]), undefined);
	const told = provider.requests[1].messages.find((m) => m.role === 'tool');
	assert.ok(told && told.role === 'tool' && told.content === 'The text was not found.');
});

test('the request the user sees is the one the check returned, with its diff', async () => {
	const probe: Probe = { reviews: 0, runs: [], state: '' };
	const approval = new FakeApproval(['approve']);
	await go(changeTool(probe, () => shownRequest), { approval });
	assert.strictEqual(approval.requests.length, 1);
	const [request] = approval.requests;
	assert.deepStrictEqual([request.kind, request.risk, request.path, request.change], ['edit_file', 'write', 'a.ts', 'edit']);
	assert.deepStrictEqual(request.diff?.lines.map((l) => `${l.kind}:${l.text}`), ['remove:a', 'add:b']);
});

test('the check looks at the workspace as it is when the call is made, not when the tools were set up', async () => {
	const probe: Probe = { reviews: 0, runs: [], state: 'before' };
	const seen: string[] = [];
	const tool = changeTool(probe, (p) => (seen.push(p.state), shownRequest));
	probe.state = 'after';
	await go(tool, { approval: new FakeApproval(['approve']) });
	assert.deepStrictEqual(seen, ['after']);
});

test('approve runs the call with approval; reject does not run it and the assistant is told', async () => {
	const approved: Probe = { reviews: 0, runs: [], state: '' };
	await go(changeTool(approved, () => shownRequest), { approval: new FakeApproval(['approve']) });
	assert.deepStrictEqual(approved.runs, [true]);

	const rejected: Probe = { reviews: 0, runs: [], state: '' };
	const { results } = await go(changeTool(rejected, () => shownRequest), { approval: new FakeApproval(['reject']) });
	assert.deepStrictEqual(rejected.runs, []);
	assert.deepStrictEqual(results.map((r) => [r.ok, r.code]), [[false, 'declined']]);
});

test('with no way to ask, the call is refused and the check is never made', async () => {
	const probe: Probe = { reviews: 0, runs: [], state: '' };
	const { results } = await go(changeTool(probe, () => shownRequest));
	assert.strictEqual(probe.reviews, 0, 'nothing was read for a request nobody can answer');
	assert.deepStrictEqual(probe.runs, []);
	assert.deepStrictEqual(results.map((r) => [r.code, r.output]), [['refused', 'Nobody can approve this, so a.ts was not edited.']]);
});

test('a check that throws fails the call without asking; the turn goes on', async () => {
	const probe: Probe = { reviews: 0, runs: [], state: '' };
	const approval = new FakeApproval([]);
	const { results, result } = await go(
		changeTool(probe, () => {
			throw new Error('disk on fire');
		}),
		{ approval }
	);
	assert.deepStrictEqual(approval.requests, []);
	assert.deepStrictEqual(results.map((r) => [r.ok, r.output]), [[false, 'Could not check the change: disk on fire']]);
	assert.strictEqual(result.outcome, 'completed');
});

test('cancelling while the check runs ends the call as cancelled, asks nothing, and does not hang', async () => {
	const probe: Probe = { reviews: 0, runs: [], state: '' };
	const controller = new AbortController();
	const approval = new FakeApproval([]);
	const running = go(changeTool(probe, () => new Promise<ReviewResult>(() => undefined)), { approval, signal: controller.signal });
	await new Promise((resolve) => setTimeout(resolve, 20));
	controller.abort();
	const { results, result, events } = await Promise.race([running, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('still checking after the cancel')), 1000))]);
	assert.deepStrictEqual(approval.requests, []);
	assert.deepStrictEqual(probe.runs, []);
	assert.deepStrictEqual(results.map((r) => [r.ok, r.code]), [[false, 'cancelled']]);
	assert.strictEqual(result.outcome, 'cancelled');
	assert.strictEqual(events.types().at(-1), 'done:cancelled');
	assert.strictEqual(toolHistoryProblem([user, ...result.newMessages]), undefined);
});
