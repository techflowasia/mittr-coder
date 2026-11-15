import * as assert from 'node:assert';
import { test } from 'node:test';
import { ConfigurationError, ProviderError } from '../errors';
import type { LLMChunk } from '../provider';
import { mockFetch, mockFetchNetworkError } from '../testing';
import { createAnthropicProvider } from './anthropic';

const KEY = 'sk-ant-secret-123';

function sse(event: string, data: unknown): string {
	return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}
const textDelta = (text: string) => sse('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
const stop = () => sse('message_stop', { type: 'message_stop' });

async function collect(iter: AsyncIterable<LLMChunk>): Promise<LLMChunk[]> {
	const out: LLMChunk[] = [];
	for await (const c of iter) {
		out.push(c);
	}
	return out;
}

const request = { model: 'm1', system: 'Be brief', messages: [{ id: '1', role: 'user' as const, content: 'Hi' }] };
const signal = () => new AbortController().signal;

function provider(fetchFn: ReturnType<typeof mockFetch>['fetch'], extra: Record<string, unknown> = {}) {
	return createAnthropicProvider({ apiKey: KEY, fetch: fetchFn, env: {}, ...extra });
}

test('request goes to the messages endpoint with key, version, and the expected body', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(provider(fetch).stream(request, signal()));
	const call = calls[0];
	assert.strictEqual(call.url, 'https://api.anthropic.com/v1/messages');
	assert.strictEqual(call.init.method, 'POST');
	assert.strictEqual(call.headers['x-api-key'], KEY);
	assert.strictEqual(call.headers['anthropic-version'], '2026-10-21');
	assert.strictEqual(call.headers['content-type'], 'application/json');
	assert.deepStrictEqual(call.body, {
		model: 'm1',
		max_tokens: 4096,
		messages: [{ role: 'user', content: 'Hi' }],
		stream: true,
		system: 'Be brief',
	});
});

test('system is omitted when absent; maxTokens and apiVersion can be overridden', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(provider(fetch, { maxTokens: 99, apiVersion: '2023-06-01' }).stream({ model: 'm1', messages: request.messages }, signal()));
	assert.strictEqual('system' in (calls[0].body as object), false);
	assert.strictEqual((calls[0].body as { max_tokens: number }).max_tokens, 99);
	assert.strictEqual(calls[0].headers['anthropic-version'], '2023-06-01');
});

test('maps text deltas to text chunks then done, ignoring other events', async () => {
	const { fetch } = mockFetch([
		sse('message_start', { type: 'message_start', message: {} }),
		'event: ping\ndata: {"type": "ping"}\n\n',
		sse('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }),
		textDelta('Hel'),
		sse('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'hmm' } }),
		textDelta('lo'),
		sse('content_block_stop', { type: 'content_block_stop', index: 0 }),
		sse('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
		stop(),
	]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'Hel' },
		{ type: 'text', text: 'lo' },
		{ type: 'done' },
	]);
});

test('the same text results however the bytes are split, even one byte at a time', async () => {
	const all = new TextEncoder().encode(textDelta('สวัสดี 👋') + stop());
	const oneByte = Array.from(all, (b) => new Uint8Array([b]));
	const { fetch } = mockFetch(oneByte);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'สวัสดี 👋' },
		{ type: 'done' },
	]);
});

test('stream ending before message_stop fails instead of completing', async () => {
	const { fetch } = mockFetch([textDelta('Hel')]);
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => e instanceof ProviderError && e.category === 'network' && /message_stop/.test(e.message)
	);
});

const errorCases: Array<[number, string, string]> = [
	[401, 'authentication', 'authentication_error'],
	[403, 'authentication', 'permission_error'],
	[429, 'rate_limit', 'rate_limit_error'],
	[400, 'invalid_request', 'invalid_request_error'],
	[500, 'server', 'api_error'],
	[529, 'server', 'overloaded_error'],
];
for (const [status, category, vendorType] of errorCases) {
	test(`HTTP ${status} becomes category ${category} and keeps the vendor message`, async () => {
		const body = JSON.stringify({ type: 'error', error: { type: vendorType, message: 'vendor says no' }, request_id: 'req_1' });
		const { fetch } = mockFetch([body], { status });
		await assert.rejects(
			() => collect(provider(fetch).stream(request, signal())),
			(e: ProviderError) => e.category === category && e.status === status && e.message.includes('vendor says no')
		);
	});
}

test('a non-JSON error body still yields a categorized error without echoing the body', async () => {
	const { fetch } = mockFetch(['<html>Bad Gateway secret-page</html>'], { status: 502 });
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => e.category === 'server' && !e.message.includes('secret-page') && e.message.includes('502')
	);
});

test('the API key is redacted from error messages', async () => {
	const body = JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: `invalid key ${KEY}` } });
	const { fetch } = mockFetch([body], { status: 401 });
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => !e.message.includes(KEY) && e.message.includes('[redacted]')
	);
});

test('an error event inside the stream fails after the text already yielded', async () => {
	const { fetch } = mockFetch([textDelta('Hel'), sse('error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })]);
	const seen: LLMChunk[] = [];
	await assert.rejects(async () => {
		for await (const c of provider(fetch).stream(request, signal())) {
			seen.push(c);
		}
	}, (e: ProviderError) => e.category === 'server' && /Overloaded/.test(e.message));
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'Hel' }]);
});

test('an unreachable network becomes category network', async () => {
	const { fetch } = mockFetchNetworkError(`connect failed for key ${KEY}`);
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => e.category === 'network' && !e.message.includes(KEY)
	);
});

test('aborting mid-stream aborts the request and ends the stream without raising', async () => {
	const { fetch, calls } = mockFetch([textDelta('Hel')], { hang: true });
	const controller = new AbortController();
	const seen: LLMChunk[] = [];
	for await (const c of provider(fetch).stream(request, controller.signal)) {
		seen.push(c);
		controller.abort();
	}
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'Hel' }]);
	assert.strictEqual(calls[0].init.signal, controller.signal);
});

test('aborting before the response arrives ends the stream quietly', async () => {
	const { fetch } = mockFetch([stop()]);
	const controller = new AbortController();
	controller.abort();
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, controller.signal)), []);
});

test('creation fails for an empty key and for an insecure base URL, before any request', () => {
	const { fetch, calls } = mockFetch([]);
	assert.throws(() => createAnthropicProvider({ apiKey: '  ', fetch, env: {} }), ConfigurationError);
	assert.throws(() => createAnthropicProvider({ apiKey: KEY, fetch, env: {}, baseUrl: 'http://example.com' }), ConfigurationError);
	assert.strictEqual(calls.length, 0);
});

test('base URL comes from explicit, host config, then ANTHROPIC_BASE_URL', async () => {
	const cases: Array<[Record<string, unknown>, string]> = [
		[{ baseUrl: 'https://explicit.test', config: { get: () => 'https://config.test' }, env: { ANTHROPIC_BASE_URL: 'https://env.test' } }, 'https://explicit.test/v1/messages'],
		[{ config: { get: () => 'https://config.test' }, env: { ANTHROPIC_BASE_URL: 'https://env.test' } }, 'https://config.test/v1/messages'],
		[{ env: { ANTHROPIC_BASE_URL: 'https://env.test/' } }, 'https://env.test/v1/messages'],
	];
	for (const [extra, expected] of cases) {
		const { fetch, calls } = mockFetch([stop()]);
		await collect(createAnthropicProvider({ apiKey: KEY, fetch, ...extra }).stream(request, signal()));
		assert.strictEqual(calls[0].url, expected);
	}
});

test('a base URL that already ends in /v1 does not produce /v1/v1/messages', async () => {
	const cases: Array<[string, string]> = [
		['https://gw.test/v1', 'https://gw.test/v1/messages'],
		['https://gw.test/v1/', 'https://gw.test/v1/messages'],
		['https://gw.test/prefix/v1', 'https://gw.test/prefix/v1/messages'],
		['https://gw.test/v1beta', 'https://gw.test/v1beta/v1/messages'],
	];
	for (const [baseUrl, expected] of cases) {
		const { fetch, calls } = mockFetch([stop()]);
		await collect(createAnthropicProvider({ apiKey: KEY, fetch, env: {}, baseUrl }).stream(request, signal()));
		assert.strictEqual(calls[0].url, expected);
	}
});

// ---- tools ----

const toolStart = (index: number, id: string, name: string) =>
	sse('content_block_start', { type: 'content_block_start', index, content_block: { type: 'tool_use', id, name, input: {} } });
const jsonDelta = (index: number, partial: string) =>
	sse('content_block_delta', { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: partial } });
const blockStop = (index: number) => sse('content_block_stop', { type: 'content_block_stop', index });
const toolUseEnd = () => sse('message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use' } });

const readFileTool = {
	name: 'read_file',
	description: 'Read a file',
	inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
};

test('tools are offered in the vendor format, and no tool key is sent without tools', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(provider(fetch).stream({ ...request, tools: [readFileTool] }, signal()));
	assert.deepStrictEqual((calls[0].body as { tools: unknown }).tools, [
		{ name: 'read_file', description: 'Read a file', input_schema: readFileTool.inputSchema },
	]);

	for (const tools of [undefined, []]) {
		const second = mockFetch([stop()]);
		await collect(provider(second.fetch).stream({ ...request, tools }, signal()));
		assert.strictEqual('tools' in (second.calls[0].body as object), false);
	}
});

test('streamed input fragments become one complete call, in order with the text', async () => {
	const { fetch } = mockFetch([
		textDelta('Let me check'),
		toolStart(1, 'toolu_1', 'read_file'),
		jsonDelta(1, ''),
		jsonDelta(1, '{"path":'),
		jsonDelta(1, '"src/a.ts"}'),
		blockStop(1),
		toolUseEnd(),
		stop(),
	]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'Let me check' },
		{ type: 'tool_call', call: { id: 'toolu_1', name: 'read_file', input: { path: 'src/a.ts' } } },
		{ type: 'done' },
	]);
});

test('two calls in one reply arrive as two complete calls in order', async () => {
	const { fetch } = mockFetch([
		toolStart(0, 'a', 'list_files'),
		jsonDelta(0, '{"dir":"src"}'),
		blockStop(0),
		toolStart(1, 'b', 'read_file'),
		jsonDelta(1, '{"path":"x"}'),
		blockStop(1),
		toolUseEnd(),
		stop(),
	]);
	const chunks = await collect(provider(fetch).stream(request, signal()));
	assert.deepStrictEqual(chunks.map((c) => (c.type === 'tool_call' ? `${c.call.id}:${c.call.name}` : c.type)), ['a:list_files', 'b:read_file', 'done']);
});

test('a call with no input arrives with an empty object', async () => {
	const { fetch } = mockFetch([toolStart(0, 'a', 'list_files'), jsonDelta(0, ''), blockStop(0), stop()]);
	const [call] = await collect(provider(fetch).stream(request, signal()));
	assert.deepStrictEqual(call, { type: 'tool_call', call: { id: 'a', name: 'list_files', input: {} } });
});

test('input that cannot be read still yields the call, without input, and does not fail the stream', async () => {
	const truncated = mockFetch([toolStart(0, 'a', 'read_file'), jsonDelta(0, '{"path":"src/'), blockStop(0), stop()]);
	assert.deepStrictEqual(await collect(provider(truncated.fetch).stream(request, signal())), [
		{ type: 'tool_call', call: { id: 'a', name: 'read_file', input: undefined } },
		{ type: 'done' },
	]);
	// The reply was cut off before the block closed.
	const unclosed = mockFetch([toolStart(0, 'a', 'read_file'), jsonDelta(0, '{"path":'), stop()]);
	assert.deepStrictEqual(await collect(provider(unclosed.fetch).stream(request, signal())), [
		{ type: 'tool_call', call: { id: 'a', name: 'read_file', input: undefined } },
		{ type: 'done' },
	]);
});

test('plain text history is sent as plain strings, exactly as before tools existed', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(
		provider(fetch).stream(
			{ model: 'm', messages: [{ id: '1', role: 'user', content: 'Hi' }, { id: '2', role: 'assistant', content: 'Hello' }, { id: '3', role: 'user', content: 'Again' }] },
			signal()
		)
	);
	assert.deepStrictEqual((calls[0].body as { messages: unknown }).messages, [
		{ role: 'user', content: 'Hi' },
		{ role: 'assistant', content: 'Hello' },
		{ role: 'user', content: 'Again' },
	]);
});

test('a call and its result in history are sent as tool_use and tool_result matched by id', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(
		provider(fetch).stream(
			{
				model: 'm',
				tools: [readFileTool],
				messages: [
					{ id: '1', role: 'user', content: 'Read it' },
					{ id: '2', role: 'assistant', content: 'Reading', toolCalls: [{ id: 'c1', name: 'read_file', input: { path: 'a.ts' } }] },
					{ id: '3', role: 'tool', callId: 'c1', ok: true, content: 'file text' },
				],
			},
			signal()
		)
	);
	assert.deepStrictEqual((calls[0].body as { messages: unknown }).messages, [
		{ role: 'user', content: 'Read it' },
		{
			role: 'assistant',
			content: [
				{ type: 'text', text: 'Reading' },
				{ type: 'tool_use', id: 'c1', name: 'read_file', input: { path: 'a.ts' } },
			],
		},
		{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'c1', content: 'file text' }] },
	]);
});

test('two calls and two results: both results share one user message, each matched to its call', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(
		provider(fetch).stream(
			{
				model: 'm',
				messages: [
					{ id: '1', role: 'user', content: 'Go' },
					{
						id: '2',
						role: 'assistant',
						content: '',
						toolCalls: [
							{ id: 'c1', name: 'list_files', input: {} },
							{ id: 'c2', name: 'read_file', input: { path: 'x' } },
						],
					},
					{ id: '3', role: 'tool', callId: 'c1', ok: true, content: 'one' },
					{ id: '4', role: 'tool', callId: 'c2', ok: true, content: 'two' },
				],
			},
			signal()
		)
	);
	const messages = (calls[0].body as { messages: Array<{ role: string; content: unknown }> }).messages;
	assert.strictEqual(messages.length, 3);
	assert.deepStrictEqual(messages[2], {
		role: 'user',
		content: [
			{ type: 'tool_result', tool_use_id: 'c1', content: 'one' },
			{ type: 'tool_result', tool_use_id: 'c2', content: 'two' },
		],
	});
});

test('an assistant message with only a call has no empty text part, and a call without input is sent as {}', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(
		provider(fetch).stream(
			{
				model: 'm',
				messages: [
					{ id: '1', role: 'user', content: 'Go' },
					{ id: '2', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'read_file', input: undefined }] },
					{ id: '3', role: 'tool', callId: 'c1', ok: false, content: 'invalid input' },
				],
			},
			signal()
		)
	);
	const messages = (calls[0].body as { messages: Array<{ content: unknown }> }).messages;
	assert.deepStrictEqual(messages[1].content, [{ type: 'tool_use', id: 'c1', name: 'read_file', input: {} }]);
});

test('a failed result is flagged as an error', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(
		provider(fetch).stream(
			{
				model: 'm',
				messages: [
					{ id: '1', role: 'user', content: 'Go' },
					{ id: '2', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'read_file', input: {} }] },
					{ id: '3', role: 'tool', callId: 'c1', ok: false, content: 'File not found' },
				],
			},
			signal()
		)
	);
	const messages = (calls[0].body as { messages: Array<{ content: Array<Record<string, unknown>> }> }).messages;
	assert.deepStrictEqual(messages[2].content, [{ type: 'tool_result', tool_use_id: 'c1', content: 'File not found', is_error: true }]);
});

test('a user message right after tool results joins the same user message so roles keep alternating', async () => {
	const { fetch, calls } = mockFetch([stop()]);
	await collect(
		provider(fetch).stream(
			{
				model: 'm',
				messages: [
					{ id: '1', role: 'user', content: 'Go' },
					{ id: '2', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'read_file', input: {} }] },
					{ id: '3', role: 'tool', callId: 'c1', ok: true, content: 'text' },
					{ id: '4', role: 'user', content: 'Thanks' },
				],
			},
			signal()
		)
	);
	const messages = (calls[0].body as { messages: Array<{ role: string; content: unknown }> }).messages;
	assert.deepStrictEqual(messages.map((m) => m.role), ['user', 'assistant', 'user']);
	assert.deepStrictEqual(messages[2].content, [
		{ type: 'tool_result', tool_use_id: 'c1', content: 'text' },
		{ type: 'text', text: 'Thanks' },
	]);
});

test('it reports the host it sends data to: the default address, a gateway, or a local server with a port', () => {
	const endpoint = (extra: Record<string, unknown>) => createAnthropicProvider({ apiKey: KEY, env: {}, ...extra }).endpoint;
	assert.strictEqual(endpoint({}), 'api.anthropic.com');
	assert.strictEqual(endpoint({ baseUrl: 'https://gateway.example.com' }), 'gateway.example.com');
	assert.strictEqual(endpoint({ baseUrl: 'https://gateway.example.com/v1' }), 'gateway.example.com', 'the path (even /v1) is not part of it');
	assert.strictEqual(endpoint({ baseUrl: 'http://localhost:8080' }), 'localhost:8080');
	assert.strictEqual(endpoint({ baseUrl: 'https://gateway.example.com:8443' }), 'gateway.example.com:8443');
	assert.strictEqual(endpoint({ env: { ANTHROPIC_BASE_URL: 'https://from-env.example.com/v1' } }), 'from-env.example.com');
});

test('the reported host has no credentials, query, or key in it', () => {
	const provider = createAnthropicProvider({ apiKey: KEY, env: {}, baseUrl: 'https://user:pa55@gw.example.com/v1?token=abc#frag' });
	assert.strictEqual(provider.endpoint, 'gw.example.com');
	assert.ok(!String(provider.endpoint).includes(KEY));
});
