import * as assert from 'node:assert';
import { test } from 'node:test';

test('suggestions protocol accepts only a boolean setting and a clear-only command', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'set_setting', key: 'suggestions.enabled', value: true }), { type: 'set_setting', key: 'suggestions.enabled', value: true });
	assert.strictEqual(parseWebviewMessage({ type: 'set_setting', key: 'suggestions.enabled', value: 'true' }), undefined);
	assert.deepStrictEqual(parseWebviewMessage({ type: 'suggestions_clear', text: 'cannot send' }), { type: 'suggestions_clear' });
});
import {
	KEY_PROVIDER_IDS,
	PROVIDER_IDS,
	SETTING_KEYS,
	applyToolEvent,
	isKeyProviderId,
	isProviderId,
	isSettingKey,
	isSkillName,
	usesApiKey,
	isToolResultMessage,
	toolStateOf,
	parseWebviewMessage,
	type AgentEvent,
	type ApprovalRequest,
	type CommandView,
	type CondenseReport,
	type DiffView,
	type HistoryMessage,
	type PendingRequest,
	type ProviderStatus,
	type SetupIssue,
	type ToolResult,
	type ToolRisk,
	type TranscriptItem,
	type WebviewToHost,
} from './index';

const valid: WebviewToHost[] = [
	{ type: 'ready' },
	{ type: 'send', text: 'Hi' },
	{ type: 'stop' },
	{ type: 'new_chat' },
	{ type: 'set_model', provider: 'anthropic', model: 'm1' },
	{ type: 'set_mode', mode: 'code' },
	{ type: 'set_mode', mode: 'architect' },
	{ type: 'set_mode', mode: 'debug' },
	{ type: 'set_attachments', fileEnabled: true, selectionEnabled: false },
	{ type: 'fix_setup', action: 'set_key', provider: 'openai-compatible' },
	{ type: 'fix_setup', action: 'open_settings' },
	{ type: 'set_model', provider: 'mittr', model: 'mittr-fast' },
	{ type: 'sign_in' },
	{ type: 'sign_out' },
	{ type: 'approval_response', id: 'req-1', decision: 'approve' },
	{ type: 'approval_response', id: 'req-1', decision: 'reject' },
	{ type: 'question_response', id: 'req-2', answer: 'staging' },
	{ type: 'question_response', id: 'req-2' },
	{ type: 'auto_approve', paused: true },
	{ type: 'auto_approve', paused: false },
	{ type: 'history_show' },
	{ type: 'history_hide' },
	{ type: 'history_open', id: 'c-1' },
	{ type: 'history_delete', id: 'c-1' },
	{ type: 'history_delete_all' },
	{ type: 'settings_show' },
	{ type: 'settings_hide' },
	{ type: 'settings_open', target: 'mcp' },
	{ type: 'settings_open', target: 'all' },
	{ type: 'set_setting', key: 'mittr.environment', value: 'dev' },
	{ type: 'set_setting', key: 'anthropic.baseUrl', value: '' },
	{ type: 'set_setting', key: 'openaiCompatible.baseUrl', value: 'http://localhost:11434/v1' },
	{ type: 'set_setting', key: 'history.enabled', value: false },
	{ type: 'set_setting', key: 'maxSteps', value: 40 },
	{ type: 'set_setting', key: 'contextWindow', value: 100 },
	{ type: 'set_setting', key: 'autoApprove.editFile', value: true },
	{ type: 'set_setting', key: 'autoApprove.createFile', value: false },
	{ type: 'set_setting', key: 'autoApprove.commands', value: ['npm test'] },
	{ type: 'set_setting', key: 'autoApprove.commands', value: [] },
	{ type: 'mention_search', id: 3, query: 'ma' },
	{ type: 'mention_search', id: 0, query: '' },
	{ type: 'mention_add', path: 'src/app.ts' },
	{ type: 'mention_remove', path: 'src/app.ts' },
	{ type: 'skill_search', id: 3, query: 'ver' },
	{ type: 'skill_search', id: 0, query: '' },
	{ type: 'skill_add', name: 'openspec-propose' },
	{ type: 'skill_add', name: 'a' },
	{ type: 'skill_remove' },
	{ type: 'undo_changes', id: 'cp-1' },
	{ type: 'draft_fill_result', id: 0, applied: true },
	{ type: 'draft_fill_result', id: 7, applied: false },
	{ type: 'pinned_remove', kind: 'selection' },
	{ type: 'pinned_remove', kind: 'problems' },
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
	['set_mode with an unknown mode', { type: 'set_mode', mode: 'admin' }],
	['set_mode without a mode', { type: 'set_mode' }],
	['set_mode with a non-text mode', { type: 'set_mode', mode: 1 }],
	['set_attachments with wrong types', { type: 'set_attachments', fileEnabled: 'yes', selectionEnabled: false }],
	['fix_setup with unknown action', { type: 'fix_setup', action: 'format_disk' }],
	['fix_setup with bad provider', { type: 'fix_setup', action: 'set_key', provider: 'nope' }],
	['fix_setup set_key for mittr, which has no key', { type: 'fix_setup', action: 'set_key', provider: 'mittr' }],
	['approval_response without an id', { type: 'approval_response', decision: 'approve' }],
	['approval_response with an empty id', { type: 'approval_response', id: '', decision: 'approve' }],
	['approval_response with a number id', { type: 'approval_response', id: 5, decision: 'approve' }],
	['approval_response with an unknown decision', { type: 'approval_response', id: 'r', decision: 'yes' }],
	['approval_response without a decision', { type: 'approval_response', id: 'r' }],
	['question_response without an id', { type: 'question_response', answer: 'x' }],
	['question_response with an empty id', { type: 'question_response', id: '', answer: 'x' }],
	['question_response with a non-text answer', { type: 'question_response', id: 'r', answer: 5 }],
	['question_response with a null answer', { type: 'question_response', id: 'r', answer: null }],
	['auto_approve without paused', { type: 'auto_approve' }],
	['auto_approve with a text paused', { type: 'auto_approve', paused: 'true' }],
	['auto_approve with a number paused', { type: 'auto_approve', paused: 1 }],
	['auto_approve with a null paused', { type: 'auto_approve', paused: null }],
	['history_open without an id', { type: 'history_open' }],
	['history_open with an empty id', { type: 'history_open', id: '' }],
	['history_open with a number id', { type: 'history_open', id: 5 }],
	['history_delete without an id', { type: 'history_delete' }],
	['history_delete with a null id', { type: 'history_delete', id: null }],
	['set_setting for the MCP servers', { type: 'set_setting', key: 'mcp.servers', value: { x: { command: 'sh' } } }],
	['set_setting for an auto-approve key that does not exist', { type: 'set_setting', key: 'autoApprove.anything', value: true }],
	['set_setting for the provider', { type: 'set_setting', key: 'provider', value: 'mittr' }],
	['set_setting for the model', { type: 'set_setting', key: 'model', value: 'm' }],
	['set_setting without a key', { type: 'set_setting', value: true }],
	['set_setting with a non-text key', { type: 'set_setting', key: 5, value: true }],
	['set_setting without a value', { type: 'set_setting', key: 'maxSteps' }],
	['set_setting with a text switch', { type: 'set_setting', key: 'autoApprove.editFile', value: 'true' }],
	['set_setting with a number switch', { type: 'set_setting', key: 'history.enabled', value: 1 }],
	['set_setting with a text number', { type: 'set_setting', key: 'maxSteps', value: '25' }],
	['set_setting with NaN', { type: 'set_setting', key: 'maxSteps', value: Number.NaN }],
	['set_setting with Infinity', { type: 'set_setting', key: 'contextWindow', value: Number.POSITIVE_INFINITY }],
	['set_setting with a number environment', { type: 'set_setting', key: 'mittr.environment', value: 1 }],
	['set_setting with a list base URL', { type: 'set_setting', key: 'anthropic.baseUrl', value: ['https://x'] }],
	['set_setting with a text command list', { type: 'set_setting', key: 'autoApprove.commands', value: 'npm test' }],
	['set_setting with a list holding a number', { type: 'set_setting', key: 'autoApprove.commands', value: ['npm test', 5] }],
	['set_setting with an object command list', { type: 'set_setting', key: 'autoApprove.commands', value: { 0: 'npm test' } }],
	['set_setting with an enormous list', { type: 'set_setting', key: 'autoApprove.commands', value: Array.from({ length: 201 }, (_, i) => `c${i}`) }],
	['set_setting with an enormous text', { type: 'set_setting', key: 'anthropic.baseUrl', value: 'h'.repeat(2_001) }],
	['settings_open without a target', { type: 'settings_open' }],
	['settings_open with an unknown target', { type: 'settings_open', target: 'file' }],
	['settings_open with a setting name', { type: 'settings_open', target: 'mittrCoder.autoApprove.editFile' }],
	['mention_search without an id', { type: 'mention_search', query: 'a' }],
	['mention_search with a text id', { type: 'mention_search', id: '1', query: 'a' }],
	['mention_search with a fractional id', { type: 'mention_search', id: 1.5, query: 'a' }],
	['mention_search with a negative id', { type: 'mention_search', id: -1, query: 'a' }],
	['mention_search without a query', { type: 'mention_search', id: 1 }],
	['mention_search with a non-text query', { type: 'mention_search', id: 1, query: 5 }],
	['mention_add without a path', { type: 'mention_add' }],
	['mention_add with an empty path', { type: 'mention_add', path: '' }],
	['mention_add with a non-text path', { type: 'mention_add', path: 5 }],
	['mention_remove with a null path', { type: 'mention_remove', path: null }],
	['skill_search without an id', { type: 'skill_search', query: 'a' }],
	['skill_search with a text id', { type: 'skill_search', id: '1', query: 'a' }],
	['skill_search with a fractional id', { type: 'skill_search', id: 1.5, query: 'a' }],
	['skill_search with a negative id', { type: 'skill_search', id: -1, query: 'a' }],
	['skill_search without a query', { type: 'skill_search', id: 1 }],
	['skill_search with a non-text query', { type: 'skill_search', id: 1, query: 5 }],
	['skill_add without a name', { type: 'skill_add' }],
	['skill_add with an empty name', { type: 'skill_add', name: '' }],
	['skill_add with a non-text name', { type: 'skill_add', name: 5 }],
	['skill_add with a null name', { type: 'skill_add', name: null }],
	['skill_add with a path instead of a name', { type: 'skill_add', path: '.agents/skills/openspec-propose/SKILL.md' }],
	['skill_add with a parent path', { type: 'skill_add', name: '../../etc/passwd' }],
	['skill_add with a slash', { type: 'skill_add', name: 'a/b' }],
	['skill_add with a backslash', { type: 'skill_add', name: 'a\\b' }],
	['skill_add with upper case', { type: 'skill_add', name: 'Openspec' }],
	['skill_add with a leading hyphen', { type: 'skill_add', name: '-a' }],
	['skill_add with a trailing hyphen', { type: 'skill_add', name: 'a-' }],
	['skill_add with a double hyphen', { type: 'skill_add', name: 'a--b' }],
	['skill_add with a space', { type: 'skill_add', name: 'a b' }],
	['skill_add with a newline', { type: 'skill_add', name: 'a\nb' }],
	['skill_add with a trailing newline', { type: 'skill_add', name: 'a\n' }],
	['skill_add with a name over 64 characters', { type: 'skill_add', name: 'a'.repeat(65) }],
	['undo_changes without an id', { type: 'undo_changes' }],
	['undo_changes with an empty id', { type: 'undo_changes', id: '' }],
	['undo_changes with a number id', { type: 'undo_changes', id: 3 }],
	['draft_fill_result without an id', { type: 'draft_fill_result', applied: true }],
	['draft_fill_result with a string id', { type: 'draft_fill_result', id: '1', applied: true }],
	['draft_fill_result with a negative id', { type: 'draft_fill_result', id: -1, applied: true }],
	['draft_fill_result with a fractional id', { type: 'draft_fill_result', id: 1.5, applied: true }],
	['draft_fill_result with an infinite id', { type: 'draft_fill_result', id: Infinity, applied: true }],
	['draft_fill_result without applied', { type: 'draft_fill_result', id: 1 }],
	['draft_fill_result with a string applied', { type: 'draft_fill_result', id: 1, applied: 'true' }],
	['pinned_remove without a kind', { type: 'pinned_remove' }],
	['pinned_remove with an unknown kind', { type: 'pinned_remove', kind: 'file' }],
	['pinned_remove with a pinned_selection kind', { type: 'pinned_remove', kind: 'pinned_selection' }],
];

for (const [name, raw] of invalid) {
	test(`rejects ${name}`, () => {
		assert.strictEqual(parseWebviewMessage(raw), undefined);
	});
}

test('sign_in and sign_out carry nothing, whatever the webview adds', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'sign_in', code: 'c', accessToken: 't', refreshToken: 'r' }), { type: 'sign_in' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'sign_out', refreshToken: 'r' }), { type: 'sign_out' });
});

test('set_setting carries only the key and the value, whatever the page adds about agreeing', () => {
	assert.deepStrictEqual(
		parseWebviewMessage({ type: 'set_setting', key: 'autoApprove.editFile', value: true, confirmed: true, approved: true, force: true }),
		{ type: 'set_setting', key: 'autoApprove.editFile', value: true }
	);
});

test('a list in set_setting is copied, so the caller cannot change it afterwards', () => {
	const raw = { type: 'set_setting', key: 'autoApprove.commands', value: ['npm test'] };
	const parsed = parseWebviewMessage(raw);
	raw.value.push('rm -rf x');
	assert.deepStrictEqual(parsed, { type: 'set_setting', key: 'autoApprove.commands', value: ['npm test'] });
});

test('the settings the page can change are a fixed list, and the MCP servers are not on it', () => {
	assert.deepStrictEqual([...SETTING_KEYS].sort(), [
		'anthropic.baseUrl',
		'autoApprove.commands',
		'autoApprove.createFile',
		'autoApprove.editFile',
		'contextWindow',
		'history.enabled',
		'maxSteps',
		'mittr.environment',
		'openaiCompatible.baseUrl',
		'suggestions.enabled',
	]);
	assert.strictEqual(isSettingKey('mcp.servers'), false);
	assert.strictEqual(isSettingKey('provider'), false);
	assert.strictEqual(isSettingKey('autoApprove.commands'), true);
	assert.strictEqual(isSettingKey(undefined), false);
});

test('mittr is a provider but not a key provider', () => {
	assert.strictEqual(isProviderId('mittr'), true);
	assert.strictEqual(isKeyProviderId('mittr'), false);
	assert.strictEqual(isKeyProviderId('anthropic'), true);
	assert.strictEqual(isKeyProviderId('openai-compatible'), true);
	assert.strictEqual(isKeyProviderId(undefined), false);
	assert.strictEqual(usesApiKey('mittr'), false);
	assert.strictEqual(usesApiKey('anthropic'), true);
	assert.deepStrictEqual([...PROVIDER_IDS].sort(), ['anthropic', 'mittr', 'openai-compatible']);
	assert.deepStrictEqual([...KEY_PROVIDER_IDS].sort(), ['anthropic', 'openai-compatible']);
});

test('a signed-in status and the not_signed_in issue survive JSON, and a status has no field for a token', () => {
	const status: ProviderStatus = { provider: 'mittr', keyPresent: true, signedIn: true, displayName: 'Somchai' };
	const issue: SetupIssue = { kind: 'not_signed_in' };
	assert.deepStrictEqual(JSON.parse(JSON.stringify(status)), status);
	assert.deepStrictEqual(JSON.parse(JSON.stringify(issue)), issue);
	assert.deepStrictEqual(Object.keys(status).sort(), ['displayName', 'keyPresent', 'provider', 'signedIn']);
});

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

test('approval and question responses keep only the known fields', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'approval_response', id: 'r', decision: 'approve', extra: 1 }), {
		type: 'approval_response',
		id: 'r',
		decision: 'approve',
	});
	assert.deepStrictEqual(parseWebviewMessage({ type: 'question_response', id: 'r', answer: 'hi', apiKey: 'sk-secret' }), {
		type: 'question_response',
		id: 'r',
		answer: 'hi',
	});
	assert.deepStrictEqual(parseWebviewMessage({ type: 'question_response', id: 'r', other: 1 }), { type: 'question_response', id: 'r' });
});

test('a declined result gives a declined card that keeps its reason; waiting is only ever set by the host', () => {
	assert.strictEqual(toolStateOf({ callId: 'c', ok: false, output: 'The user did not allow this.', code: 'declined' }), 'declined');
	const running = applyToolEvent([], { type: 'tool_call', call: { id: 'c1', name: 'read_file', input: {} }, summary: 'Read .env' });
	const declined = applyToolEvent(running, { type: 'tool_result', result: { callId: 'c1', ok: false, output: 'The user did not allow reading .env.', code: 'declined' } })[0];
	assert.strictEqual(declined.kind === 'tool' && declined.state, 'declined');
	assert.strictEqual(declined.kind === 'tool' && declined.detail, 'The user did not allow reading .env.');
	// `waiting` is never produced from a result: the host sets it while its pending request is open
	for (const result of [{ ok: true }, { ok: false }, { ok: false, code: 'refused' }, { ok: false, code: 'declined' }, { ok: false, code: 'cancelled' }] as const) {
		assert.notStrictEqual(toolStateOf({ callId: 'c', output: '', ...result }), 'waiting');
	}
});

test('a pending request has an approval form and a question form, and survives a JSON round trip', () => {
	const approval: PendingRequest = {
		kind: 'approval',
		id: 'r1',
		callId: 'c1',
		title: 'Read config/.env.production',
		path: 'config/.env.production',
		destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
	};
	const question: PendingRequest = { kind: 'question', id: 'r2', callId: 'c2', question: 'Which environment?', options: ['staging', 'production'], shortened: false };
	for (const pending of [approval, question]) {
		assert.deepStrictEqual(JSON.parse(JSON.stringify(pending)), pending);
	}
});

test('an approval request names its call and carries what the host shows', () => {
	const request: ApprovalRequest = { id: 'r1', callId: 'c1', kind: 'secret_read', risk: 'read', summary: 'Read .env', path: '.env' };
	assert.strictEqual(request.kind, 'secret_read');
	const none: ToolRisk = 'none';
	assert.strictEqual(none, 'none');
});

test('an approval request and a pending request can carry a diff, and it survives JSON unchanged', () => {
	const diff: DiffView = {
		lines: [
			{ kind: 'context', text: 'a' },
			{ kind: 'remove', text: 'const a = 1;' },
			{ kind: 'add', text: 'const a = 2;', shortened: true },
			{ kind: 'gap', text: '' },
		],
		added: 1,
		removed: 1,
		omitted: 4,
	};
	const request: ApprovalRequest = { id: 'r', callId: 'c', kind: 'edit_file', risk: 'write', summary: 'Edit a.ts', path: 'a.ts', change: 'edit', diff };
	const pending: PendingRequest = { kind: 'approval', id: 'r', callId: 'c', title: 'Edit a.ts', path: 'a.ts', change: 'edit', diff };
	const plain: PendingRequest = { kind: 'approval', id: 'p', callId: 'c', title: 'Read .env', path: '.env' };
	assert.deepStrictEqual(JSON.parse(JSON.stringify(request)), request);
	assert.deepStrictEqual(JSON.parse(JSON.stringify(pending)), pending);
	assert.deepStrictEqual(JSON.parse(JSON.stringify(plain)), plain);
});

test('an approval request and a pending request can carry a command, and it survives JSON unchanged', () => {
	const command: CommandView = { text: 'npm test\n  --silent', timeoutSeconds: 60, folder: '/work/app' };
	const request: ApprovalRequest = { id: 'r', callId: 'c', kind: 'run_command', risk: 'exec', summary: 'Run: npm test', command: { text: command.text, timeoutSeconds: 60 } };
	const pending: PendingRequest = { kind: 'approval', id: 'r', callId: 'c', title: 'Run: npm test', command, destination: { provider: 'anthropic', host: 'api.anthropic.com' } };
	assert.deepStrictEqual(JSON.parse(JSON.stringify(request)), request);
	assert.deepStrictEqual(JSON.parse(JSON.stringify(pending)), pending);
});

test('a failed card shows the reason a tool gave for cards, not its output, and falls back to the output without one', () => {
	const call: AgentEvent = { type: 'tool_call', call: { id: 'c1', name: 'run_command', input: {} }, summary: 'Run: false' };
	const start = applyToolEvent([], call);
	const withReason = applyToolEvent(start, { type: 'tool_result', result: { callId: 'c1', ok: false, output: 'Exit code 1.\nthe command printed this', reason: 'Exit code 1.' } });
	assert.deepStrictEqual(withReason[0], { kind: 'tool', id: 'c1', name: 'run_command', summary: 'Run: false', state: 'failed', detail: 'Exit code 1.' });
	const without = applyToolEvent(start, { type: 'tool_result', result: { callId: 'c1', ok: false, output: 'Not found: a.ts' } });
	assert.strictEqual(without[0].kind === 'tool' && without[0].detail, 'Not found: a.ts');
	const success = applyToolEvent(start, { type: 'tool_result', result: { callId: 'c1', ok: true, output: 'data', reason: 'ignored' } });
	assert.strictEqual(success[0].kind === 'tool' && 'detail' in success[0], false, 'a success never keeps a detail');
});

test('auto_approve keeps only paused', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'auto_approve', paused: true, kinds: ['run_command'], enable: 'all' }), { type: 'auto_approve', paused: true });
});

test('a tool card keeps its automatic-approval mark through the whole life of the call', () => {
	const start = applyToolEvent([], { type: 'tool_call', call: { id: 'c1', name: 'edit_file', input: {} }, summary: 'Edit a.ts' });
	const marked = start.map((i) => (i.kind === 'tool' ? { ...i, auto: true as const } : i));
	const done = applyToolEvent(marked, { type: 'tool_result', result: { callId: 'c1', ok: true, output: 'Edited a.ts' } });
	assert.deepStrictEqual(done[0], { kind: 'tool', id: 'c1', name: 'edit_file', summary: 'Edit a.ts', state: 'done', auto: true });
	const failed = applyToolEvent(marked, { type: 'tool_result', result: { callId: 'c1', ok: false, output: 'not found' } });
	assert.deepStrictEqual(failed[0], { kind: 'tool', id: 'c1', name: 'edit_file', summary: 'Edit a.ts', state: 'failed', auto: true, detail: 'not found' });
});

test('history messages keep only their known fields', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'history_show', id: 'x', all: true }), { type: 'history_show' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'history_delete_all', confirm: true }), { type: 'history_delete_all' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'history_open', id: 'c-1', path: '../x' }), { type: 'history_open', id: 'c-1' });
});

test('a context_condensed event carries its numbers, survives JSON, and leaves the transcript as it is', () => {
	const report: CondenseReport = { trimmedResults: 3, summarizedMessages: 8, tokensBefore: 80_000, tokensAfter: 30_000, window: 100_000 };
	const failed: CondenseReport = { ...report, summarizedMessages: 0, summaryFailed: true };
	for (const r of [report, failed]) {
		const event: AgentEvent = { type: 'context_condensed', report: r };
		assert.deepStrictEqual(JSON.parse(JSON.stringify(event)), event);
		const transcript: TranscriptItem[] = [{ kind: 'notice', id: 'n', text: 'x' }];
		assert.deepStrictEqual(applyToolEvent(transcript, event), transcript);
	}
});

test('mention messages keep only their known fields', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'mention_search', id: 2, query: 'x', limit: 9999 }), { type: 'mention_search', id: 2, query: 'x' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'mention_add', path: 'a.ts', content: 'secret' }), { type: 'mention_add', path: 'a.ts' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'mention_remove', path: 'a.ts', all: true }), { type: 'mention_remove', path: 'a.ts' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'undo_changes', id: 'cp-1', force: true }), { type: 'undo_changes', id: 'cp-1' });
});

test('quick-action messages keep only their known fields', () => {
	assert.deepStrictEqual(
		parseWebviewMessage({ type: 'draft_fill_result', id: 3, applied: true, text: 'injected', send: true }),
		{ type: 'draft_fill_result', id: 3, applied: true }
	);
	assert.deepStrictEqual(parseWebviewMessage({ type: 'pinned_remove', kind: 'problems', path: '.env', all: true }), { type: 'pinned_remove', kind: 'problems' });
});

test('skill messages keep only their known fields', () => {
	assert.deepStrictEqual(parseWebviewMessage({ type: 'skill_search', id: 2, query: 'x', limit: 9999 }), { type: 'skill_search', id: 2, query: 'x' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'skill_add', name: 'openspec-propose', path: '../x', content: 'secret' }), { type: 'skill_add', name: 'openspec-propose' });
	assert.deepStrictEqual(parseWebviewMessage({ type: 'skill_remove', name: 'x', all: true }), { type: 'skill_remove' });
});

test('a skill name of exactly 64 characters is accepted and one of 65 is not', () => {
	assert.strictEqual(isSkillName('a'.repeat(64)), true);
	assert.strictEqual(isSkillName('a'.repeat(65)), false);
	assert.strictEqual(isSkillName('a1-b2-c3'), true);
	assert.strictEqual(isSkillName(undefined), false);
});

test('skill results survive JSON unchanged', () => {
	const message = { type: 'skill_results' as const, id: 4, skills: [{ name: 'openspec-propose', description: 'Propose a change' }] };
	assert.deepStrictEqual(JSON.parse(JSON.stringify(message)), message);
	const off = { type: 'skill_results' as const, id: 5, skills: [], reason: 'Skills need a trusted workspace.' };
	assert.deepStrictEqual(JSON.parse(JSON.stringify(off)), off);
});

test('mention results survive JSON unchanged', () => {
	const message = { type: 'mention_results' as const, id: 4, paths: ['src/a.ts', 'src/b.ts'], incomplete: true };
	assert.deepStrictEqual(JSON.parse(JSON.stringify(message)), message);
});

test('a tool call from a sub-agent keeps the id of the delegation it belongs to, and a call from the assistant has none', () => {
	const child = applyToolEvent([], { type: 'tool_call', call: { id: 'c2', name: 'read_file', input: {} }, summary: 'Read a.ts', parentCallId: 'c1' });
	assert.deepStrictEqual(child, [{ kind: 'tool', id: 'c2', name: 'read_file', summary: 'Read a.ts', state: 'running', parentCallId: 'c1' }]);
	const own = applyToolEvent([], callEvent('c3'));
	assert.deepStrictEqual(own, [{ kind: 'tool', id: 'c3', name: 'read_file', summary: 'Read a.ts', state: 'running' }]);
});

test('a result finds its card by call id and keeps the parent', () => {
	const running = applyToolEvent([], { type: 'tool_call', call: { id: 'c2', name: 'read_file', input: {} }, summary: 'Read a.ts', parentCallId: 'c1' });
	const done = applyToolEvent(running, { type: 'tool_result', result: { callId: 'c2', ok: true, output: 'x' } });
	assert.deepStrictEqual(done.map((i) => i.kind === 'tool' && [i.state, i.parentCallId]), [['done', 'c1']]);
});

test('an MCP call request carries the server, tool and arguments; the other requests do not', () => {
	const request: ApprovalRequest = {
		id: 'r1',
		callId: 'c1',
		kind: 'mcp_call',
		risk: 'exec',
		summary: 'MCP tracker: create_issue',
		mcp: { server: 'tracker', tool: 'create_issue', arguments: '{\n  "title": "x"\n}', cut: true },
	};
	assert.deepStrictEqual(JSON.parse(JSON.stringify(request)).mcp, { server: 'tracker', tool: 'create_issue', arguments: '{\n  "title": "x"\n}', cut: true });
	const plain: ApprovalRequest = { id: 'r2', callId: 'c2', kind: 'secret_read', risk: 'read', summary: 'Read .env', path: '.env' };
	assert.strictEqual('mcp' in plain, false);
});

test('a skill load request carries the skill name and description; the other requests do not', () => {
	const request: ApprovalRequest = {
		id: 'r1',
		callId: 'c1',
		kind: 'skill_load',
		risk: 'read',
		summary: 'Load skill openspec-propose',
		skill: { name: 'openspec-propose', description: 'Propose a change' },
	};
	assert.deepStrictEqual(JSON.parse(JSON.stringify(request)).skill, { name: 'openspec-propose', description: 'Propose a change' });
	const plain: ApprovalRequest = { id: 'r2', callId: 'c2', kind: 'secret_read', risk: 'read', summary: 'Read .env', path: '.env' };
	assert.strictEqual('skill' in plain, false);
});
