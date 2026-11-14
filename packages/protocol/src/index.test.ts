import * as assert from 'node:assert';
import { test } from 'node:test';
import {
	applyToolEvent,
	isToolResultMessage,
	toolStateOf,
	parseWebviewMessage,
	type AgentEvent,
	type HistoryMessage,
	type ToolResult,
	type TranscriptItem,
	type WebviewToHost,
} from './index';

const valid: WebviewToHost[] = [
	{ type: 'ready' },
	{ type: 'send', text: 'Hi' },
	{ type: 'stop' },
	{ type: 'new_chat' },
	{ type: 'set_model', provider: 'anthropic', model: 'm1' },
	{ type: 'set_attachments', fileEnabled: true, selectionEnabled: false },
	{ type: 'fix_setup', action: 'set_key', provider: 'openai-compatible' },
	{ type: 'fix_setup', action: 'open_settings' },
];

for (const message of valid) {
	test(`accepts a valid ${message.type} message`, () => {
		const parsed = parseWebviewMessage(JSON.parse(JSON.stringify(message)));
		assert.strictEqual(parsed?.type, message.type);
	});
}

const invalid: Array<[string, unknown]> = [
	['non-object', 'send'],
	['null', null],
	['array', []],
	['missing type', {}],
	['unknown type', { type: 'rm_rf' }],
	['send without text', { type: 'send' }],
	['send with wrong text type', { type: 'send', text: 5 }],
	['set_model with unknown provider', { type: 'set_model', provider: 'x', model: 'm' }],
	['set_model with wrong model type', { type: 'set_model', provider: 'anthropic', model: 1 }],
	['set_attachments with wrong types', { type: 'set_attachments', fileEnabled: 'yes', selectionEnabled: false }],
	['fix_setup with unknown action', { type: 'fix_setup', action: 'format_disk' }],
	['fix_setup with bad provider', { type: 'fix_setup', action: 'set_key', provider: 'nope' }],
];

for (const [name, raw] of invalid) {
	test(`rejects ${name}`, () => {
		assert.strictEqual(parseWebviewMessage(raw), undefined);
	});
}

test('send keeps only the known fields', () => {
	const parsed = parseWebviewMessage({ type: 'send', text: 'Hi', apiKey: 'sk-secret' });
	assert.deepStrictEqual(parsed, { type: 'send', text: 'Hi' });
});

test('history holds text messages, assistant tool calls, and tool results, told apart by role', () => {
	const history: HistoryMessage[] = [
		{ id: '1', role: 'user', content: 'Read it' },
		{ id: '2', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'read_file', input: { path: 'a.ts' } }] },
		{ id: '3', role: 'tool', callId: 'c1', ok: true, content: 'text' },
		{ id: '4', role: 'assistant', content: 'Done' },
	];
	assert.deepStrictEqual(history.map(isToolResultMessage), [false, false, true, false]);
	const result = history[2];
	assert.ok(isToolResultMessage(result));
	assert.strictEqual(result.callId, 'c1');
});

test('a plain text message needs no tool fields', () => {
	const message: HistoryMessage = { id: '1', role: 'assistant', content: 'Hi' };
	assert.strictEqual('toolCalls' in message, false);
});

test('tool events carry a summary and a result can carry a stable code', () => {
	const call: AgentEvent = { type: 'tool_call', call: { id: 'c1', name: 'read_file', input: {} }, summary: 'Read a.ts' };
	const refused: ToolResult = { callId: 'c1', ok: false, output: 'excluded', code: 'refused' };
	const failed: ToolResult = { callId: 'c2', ok: false, output: 'not found' };
	assert.strictEqual(call.type === 'tool_call' && call.summary, 'Read a.ts');
	assert.strictEqual(refused.code, 'refused');
	assert.strictEqual(failed.code, undefined);
});

test('transcript items cover cards and notices, and the JSON round trip keeps them intact', () => {
	const items: TranscriptItem[] = [
		{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read a.ts', state: 'running' },
		{ kind: 'tool', id: 'c2', name: 'read_file', summary: 'Read .env', state: 'refused', detail: 'excluded' },
		{ kind: 'notice', id: 'n1', text: 'Step limit reached' },
	];
	assert.deepStrictEqual(JSON.parse(JSON.stringify(items)), items);
});

const callEvent = (id: string, summary = 'Read a.ts'): AgentEvent => ({ type: 'tool_call', call: { id, name: 'read_file', input: {} }, summary });
const resultEvent = (result: ToolResult): AgentEvent => ({ type: 'tool_result', result });

test('a tool call adds one running card, and a repeated call event does not add a second', () => {
	const once = applyToolEvent([], callEvent('c1'));
	assert.deepStrictEqual(once, [{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read a.ts', state: 'running' }]);
	assert.strictEqual(applyToolEvent(once, callEvent('c1')).length, 1);
	assert.strictEqual(applyToolEvent(once, callEvent('c2')).length, 2);
});

test('a result sets the card state: done, failed, refused, cancelled', () => {
	const cases: Array<[ToolResult, string]> = [
		[{ callId: 'c1', ok: true, output: 'file text' }, 'done'],
		[{ callId: 'c1', ok: false, output: 'Not found: a.ts' }, 'failed'],
		[{ callId: 'c1', ok: false, output: 'excluded', code: 'refused' }, 'refused'],
		[{ callId: 'c1', ok: false, output: 'Cancelled.', code: 'cancelled' }, 'cancelled'],
	];
	for (const [result, state] of cases) {
		assert.strictEqual(toolStateOf(result), state);
		const [card] = applyToolEvent(applyToolEvent([], callEvent('c1')), resultEvent(result));
		assert.strictEqual(card.kind === 'tool' && card.state, state);
	}
});

test('only the reason of a failed or refused call is kept; what a tool returned is never on the card', () => {
	const running = applyToolEvent([], callEvent('c1'));
	const done = applyToolEvent(running, resultEvent({ callId: 'c1', ok: true, output: 'SECRET FILE TEXT' }))[0];
	assert.strictEqual('detail' in done, false);
	assert.ok(!JSON.stringify(done).includes('SECRET'));
	const failed = applyToolEvent(running, resultEvent({ callId: 'c1', ok: false, output: 'Not found: a.ts' }))[0];
	assert.strictEqual(failed.kind === 'tool' && failed.detail, 'Not found: a.ts');
	const cancelled = applyToolEvent(running, resultEvent({ callId: 'c1', ok: false, output: 'Cancelled.', code: 'cancelled' }))[0];
	assert.strictEqual('detail' in cancelled, false);
	const long = applyToolEvent(running, resultEvent({ callId: 'c1', ok: false, output: 'x'.repeat(500) }))[0];
	assert.strictEqual(long.kind === 'tool' && long.detail?.length, 200);
});

test('a result updates only its own card, ignores an unknown call, and leaves the input untouched', () => {
	const two = applyToolEvent(applyToolEvent([], callEvent('c1')), callEvent('c2'));
	const snapshot = JSON.stringify(two);
	const after = applyToolEvent(two, resultEvent({ callId: 'c2', ok: true, output: 'x' }));
	assert.deepStrictEqual(after.map((i) => (i.kind === 'tool' ? i.state : i.kind)), ['running', 'done']);
	assert.strictEqual(JSON.stringify(two), snapshot, 'the input transcript is not changed');
	assert.deepStrictEqual(applyToolEvent(two, resultEvent({ callId: 'zzz', ok: true, output: '' })), two);
});

test('events that are not tool events leave the transcript as it is, and messages keep their place', () => {
	const items: TranscriptItem[] = [{ kind: 'message', message: { id: 'm', role: 'user', content: 'Hi' } }];
	assert.deepStrictEqual(applyToolEvent(items, { type: 'done', reason: 'completed' }), items);
	const withCard = applyToolEvent(items, callEvent('c1'));
	assert.deepStrictEqual(withCard.map((i) => i.kind), ['message', 'tool']);
});
