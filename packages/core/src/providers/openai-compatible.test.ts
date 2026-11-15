import * as assert from 'node:assert';
import { test } from 'node:test';
import { ConfigurationError, ProviderError } from '../errors';
import type { LLMChunk } from '../provider';
import { mockFetch, mockFetchNetworkError } from '../testing';
import { createOpenAICompatibleProvider } from './openai-compatible';

const KEY = 'sk-openai-secret-456';
const BASE = 'https://api.example.com/v1';

const chunk = (delta: unknown, finish: string | null = null) =>
	`data: ${JSON.stringify({ object: 'chat.completion.chunk', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
const content = (text: string) => chunk({ content: text });
const DONE = 'data: [DONE]\n\n';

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
	return createOpenAICompatibleProvider({ baseUrl: BASE, apiKey: KEY, fetch: fetchFn, env: {}, ...extra });
}

test('request goes to chat completions with a bearer key, system message first, and streaming on', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	await collect(provider(fetch).stream(request, signal()));
	const call = calls[0];
	assert.strictEqual(call.url, `${BASE}/chat/completions`);
	assert.strictEqual(call.init.method, 'POST');
	assert.strictEqual(call.headers.authorization, `Bearer ${KEY}`);
	assert.deepStrictEqual(call.body, {
		model: 'm1',
		messages: [
			{ role: 'system', content: 'Be brief' },
			{ role: 'user', content: 'Hi' },
		],
		stream: true,
	});
});

test('no system message is sent when there is no system prompt', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	await collect(provider(fetch).stream({ model: 'm1', messages: request.messages }, signal()));
	assert.deepStrictEqual((calls[0].body as { messages: unknown[] }).messages, [{ role: 'user', content: 'Hi' }]);
});

test('without an API key there is no authorization header (local servers)', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	await collect(createOpenAICompatibleProvider({ baseUrl: 'http://localhost:11434/v1', fetch, env: {} }).stream(request, signal()));
	assert.strictEqual('authorization' in calls[0].headers, false);
	assert.strictEqual(calls[0].url, 'http://localhost:11434/v1/chat/completions');
});

test('maps content deltas to text then done, skipping role-only, empty, null, and no-choice chunks', async () => {
	const { fetch } = mockFetch([
		chunk({ role: 'assistant', content: '' }),
		content('Hel'),
		chunk({ content: null }),
		content('lo'),
		chunk({}, 'stop'),
		`data: ${JSON.stringify({ object: 'chat.completion.chunk', choices: [], usage: { total_tokens: 3 } })}\n\n`,
		': OPENROUTER PROCESSING\n\n',
		DONE,
	]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'Hel' },
		{ type: 'text', text: 'lo' },
		{ type: 'done' },
	]);
});

test('the same text results however the bytes are split, even one byte at a time', async () => {
	const all = new TextEncoder().encode(content('สวัสดี 👋') + DONE);
	const { fetch } = mockFetch(Array.from(all, (b) => new Uint8Array([b])));
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'สวัสดี 👋' },
		{ type: 'done' },
	]);
});

test('a clean close without [DONE] still completes', async () => {
	const { fetch } = mockFetch([content('Hel'), content('lo')]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'Hel' },
		{ type: 'text', text: 'lo' },
		{ type: 'done' },
	]);
});

const errorCases: Array<[number, string]> = [
	[401, 'authentication'],
	[403, 'authentication'],
	[429, 'rate_limit'],
	[400, 'invalid_request'],
	[404, 'invalid_request'],
	[500, 'server'],
	[503, 'server'],
];
for (const [status, category] of errorCases) {
	test(`HTTP ${status} becomes category ${category} and keeps the server message`, async () => {
		const { fetch } = mockFetch([JSON.stringify({ error: { message: 'server says no', type: 'x', code: null } })], { status });
		await assert.rejects(
			() => collect(provider(fetch).stream(request, signal())),
			(e: ProviderError) => e.category === category && e.status === status && e.message.includes('server says no')
		);
	});
}

test('a non-JSON error body still yields a categorized error without echoing the body', async () => {
	const { fetch } = mockFetch(['<html>secret-page</html>'], { status: 502 });
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => e.category === 'server' && !e.message.includes('secret-page')
	);
});

test('the API key is redacted from error messages', async () => {
	const { fetch } = mockFetch([JSON.stringify({ error: { message: `Incorrect API key provided: ${KEY}` } })], { status: 401 });
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => !e.message.includes(KEY) && e.message.includes('[redacted]')
	);
});

test('an error object inside the stream fails after the text already yielded', async () => {
	const { fetch } = mockFetch([content('Hel'), `data: ${JSON.stringify({ error: { message: 'rate limited', type: 'rate_limit_error' } })}\n\n`]);
	const seen: LLMChunk[] = [];
	await assert.rejects(async () => {
		for await (const c of provider(fetch).stream(request, signal())) {
			seen.push(c);
		}
	}, (e: ProviderError) => e.category === 'rate_limit' && /rate limited/.test(e.message));
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'Hel' }]);
});

test('an unreachable network becomes category network', async () => {
	const { fetch } = mockFetchNetworkError(`connect failed for ${KEY}`);
	await assert.rejects(
		() => collect(provider(fetch).stream(request, signal())),
		(e: ProviderError) => e.category === 'network' && !e.message.includes(KEY)
	);
});

test('aborting mid-stream aborts the request and ends the stream without raising', async () => {
	const { fetch, calls } = mockFetch([content('Hel')], { hang: true });
	const controller = new AbortController();
	const seen: LLMChunk[] = [];
	for await (const c of provider(fetch).stream(request, controller.signal)) {
		seen.push(c);
		controller.abort();
	}
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'Hel' }]);
	assert.strictEqual(calls[0].init.signal, controller.signal);
});

test('there is no default base URL: creation fails naming the sources checked', () => {
	assert.throws(
		() => createOpenAICompatibleProvider({ env: {} }),
		(e: Error) => e instanceof ConfigurationError && /OPENAI_BASE_URL/.test(e.message) && /openaiCompatible\.baseUrl/.test(e.message)
	);
});

test('creation fails for an insecure base URL from any source, before any request', () => {
	const { fetch, calls } = mockFetch([]);
	assert.throws(() => createOpenAICompatibleProvider({ baseUrl: 'http://example.com/v1', fetch, env: {} }), ConfigurationError);
	assert.throws(() => createOpenAICompatibleProvider({ fetch, env: { OPENAI_BASE_URL: 'http://example.com/v1' } }), ConfigurationError);
	assert.strictEqual(calls.length, 0);
});

test('base URL comes from explicit, host config, then OPENAI_BASE_URL', async () => {
	const cases: Array<[Record<string, unknown>, string]> = [
		[{ baseUrl: 'https://explicit.test/v1', config: { get: () => 'https://config.test/v1' }, env: { OPENAI_BASE_URL: 'https://env.test/v1' } }, 'https://explicit.test/v1/chat/completions'],
		[{ config: { get: (k: string) => (k === 'openaiCompatible.baseUrl' ? 'https://config.test/v1' : undefined) }, env: { OPENAI_BASE_URL: 'https://env.test/v1' } }, 'https://config.test/v1/chat/completions'],
		[{ env: { OPENAI_BASE_URL: 'https://env.test/v1/' } }, 'https://env.test/v1/chat/completions'],
	];
	for (const [extra, expected] of cases) {
		const { fetch, calls } = mockFetch([DONE]);
		await collect(createOpenAICompatibleProvider({ apiKey: KEY, fetch, ...extra }).stream(request, signal()));
		assert.strictEqual(calls[0].url, expected);
	}
});

// ---- tools ----

const callFragment = (index: number, parts: { id?: string; name?: string; args?: string }, finish: string | null = null) =>
	chunk(
		{
			tool_calls: [
				{
					index,
					...(parts.id ? { id: parts.id, type: 'function' } : {}),
					function: { ...(parts.name !== undefined ? { name: parts.name } : {}), ...(parts.args !== undefined ? { arguments: parts.args } : {}) },
				},
			],
		},
		finish
	);
const finishToolCalls = () => chunk({}, 'tool_calls');

const readFileTool = {
	name: 'read_file',
	description: 'Read a file',
	inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
};

test('tools are offered in the vendor format, and no tool key is sent without tools', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	await collect(provider(fetch).stream({ ...request, tools: [readFileTool] }, signal()));
	assert.deepStrictEqual((calls[0].body as { tools: unknown }).tools, [
		{ type: 'function', function: { name: 'read_file', description: 'Read a file', parameters: readFileTool.inputSchema } },
	]);

	for (const tools of [undefined, []]) {
		const second = mockFetch([DONE]);
		await collect(provider(second.fetch).stream({ ...request, tools }, signal()));
		assert.strictEqual('tools' in (second.calls[0].body as object), false);
	}
});

test('streamed argument fragments become one complete call, in order with the text', async () => {
	const { fetch } = mockFetch([
		content('Let me check'),
		callFragment(0, { id: 'call_1', name: 'read_file', args: '' }),
		callFragment(0, { args: '{"path":' }),
		callFragment(0, { args: '"src/a.ts"}' }),
		finishToolCalls(),
		DONE,
	]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'Let me check' },
		{ type: 'tool_call', call: { id: 'call_1', name: 'read_file', input: { path: 'src/a.ts' } } },
		{ type: 'done' },
	]);
});

test('two calls in one reply arrive as two complete calls in index order', async () => {
	const { fetch } = mockFetch([
		callFragment(0, { id: 'a', name: 'list_files', args: '{"dir":' }),
		callFragment(1, { id: 'b', name: 'read_file', args: '{"path":"x"}' }),
		callFragment(0, { args: '"src"}' }),
		finishToolCalls(),
		DONE,
	]);
	const chunks = await collect(provider(fetch).stream(request, signal()));
	assert.deepStrictEqual(chunks, [
		{ type: 'tool_call', call: { id: 'a', name: 'list_files', input: { dir: 'src' } } },
		{ type: 'tool_call', call: { id: 'b', name: 'read_file', input: { path: 'x' } } },
		{ type: 'done' },
	]);
});

test('a call with no arguments arrives with an empty object', async () => {
	const { fetch } = mockFetch([callFragment(0, { id: 'a', name: 'list_files', args: '' }), finishToolCalls(), DONE]);
	assert.deepStrictEqual((await collect(provider(fetch).stream(request, signal())))[0], {
		type: 'tool_call',
		call: { id: 'a', name: 'list_files', input: {} },
	});
});

test('arguments that cannot be read still yield the call, without input, and do not fail the stream', async () => {
	const { fetch } = mockFetch([callFragment(0, { id: 'a', name: 'read_file', args: '{"path":"src/' }), finishToolCalls(), DONE]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'tool_call', call: { id: 'a', name: 'read_file', input: undefined } },
		{ type: 'done' },
	]);
});

test('a server that sends no finish reason and no end marker still gets its calls flushed before done', async () => {
	const { fetch } = mockFetch([callFragment(0, { id: 'a', name: 'read_file', args: '{"path":"x"}' })]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'tool_call', call: { id: 'a', name: 'read_file', input: { path: 'x' } } },
		{ type: 'done' },
	]);
});

test('plain text history is sent as plain messages, exactly as before tools existed', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	await collect(
		provider(fetch).stream(
			{ model: 'm', messages: [{ id: '1', role: 'user', content: 'Hi' }, { id: '2', role: 'assistant', content: 'Hello' }] },
			signal()
		)
	);
	assert.deepStrictEqual((calls[0].body as { messages: unknown }).messages, [
		{ role: 'user', content: 'Hi' },
		{ role: 'assistant', content: 'Hello' },
	]);
});

test('a call and its result in history are sent as tool_calls and a tool message matched by id', async () => {
	const { fetch, calls } = mockFetch([DONE]);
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
			content: 'Reading',
			tool_calls: [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.ts"}' } }],
		},
		{ role: 'tool', tool_call_id: 'c1', content: 'file text' },
	]);
});

test('two calls and two results: one tool message per result, each matched to its call', async () => {
	const { fetch, calls } = mockFetch([DONE]);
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
	const messages = (calls[0].body as { messages: Array<Record<string, unknown>> }).messages;
	assert.deepStrictEqual(messages.slice(2), [
		{ role: 'tool', tool_call_id: 'c1', content: 'one' },
		{ role: 'tool', tool_call_id: 'c2', content: 'two' },
	]);
});

test('an assistant message with only a call has null content, and a call without input is sent as {}', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	await collect(
		provider(fetch).stream(
			{
				model: 'm',
				messages: [
					{ id: '1', role: 'user', content: 'Go' },
					{ id: '2', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'read_file', input: undefined }] },
					{ id: '3', role: 'tool', callId: 'c1', ok: true, content: 'x' },
				],
			},
			signal()
		)
	);
	const assistant = (calls[0].body as { messages: Array<Record<string, unknown>> }).messages[1];
	assert.strictEqual(assistant.content, null);
	assert.deepStrictEqual(assistant.tool_calls, [{ id: 'c1', type: 'function', function: { name: 'read_file', arguments: '{}' } }]);
});

test('a failed result is sent with an Error: prefix because this format has no error flag', async () => {
	const { fetch, calls } = mockFetch([DONE]);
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
	const messages = (calls[0].body as { messages: Array<Record<string, unknown>> }).messages;
	assert.deepStrictEqual(messages[2], { role: 'tool', tool_call_id: 'c1', content: 'Error: File not found' });
});

test('it reports the host it sends data to: a gateway, a local server with a port, or the environment', () => {
	const endpoint = (extra: Record<string, unknown>) => createOpenAICompatibleProvider({ apiKey: KEY, env: {}, ...extra }).endpoint;
	assert.strictEqual(endpoint({ baseUrl: 'https://gateway.example.com/v1' }), 'gateway.example.com');
	assert.strictEqual(endpoint({ baseUrl: 'http://localhost:11434/v1' }), 'localhost:11434');
	assert.strictEqual(endpoint({ baseUrl: 'https://api.example.com:8443/v1' }), 'api.example.com:8443');
	assert.strictEqual(endpoint({ baseUrl: undefined, env: { OPENAI_BASE_URL: 'https://from-env.example.com/v1' } }), 'from-env.example.com');
});

test('the reported host has no credentials, query, or key in it', () => {
	const provider = createOpenAICompatibleProvider({ apiKey: KEY, env: {}, baseUrl: 'https://user:pa55@gw.example.com/v1?token=abc' });
	assert.strictEqual(provider.endpoint, 'gw.example.com');
	assert.ok(!String(provider.endpoint).includes(KEY));
});
