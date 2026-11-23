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

// --- Session tokens (add-mittr-sign-in): a credential asked for per request, renewed once on 401, error codes ---

interface Reply {
	status?: number;
	headers?: Record<string, string>;
	body: string;
}

/** A fetch that answers its n-th call with the n-th reply (the last one repeats) and records every call. */
function sequenceFetch(replies: Reply[]) {
	const calls: Array<{ authorization: string | undefined }> = [];
	const fetchFn = async (_url: string, init: RequestInit = {}): Promise<Response> => {
		const headers = (init.headers ?? {}) as Record<string, string>;
		calls.push({ authorization: headers.authorization });
		const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
		return new Response(reply.body, { status: reply.status ?? 200, headers: reply.headers });
	};
	return { fetch: fetchFn, calls };
}

const unauthorized: Reply = { status: 401, body: JSON.stringify({ error: { message: 'token expired' } }) };
const ok: Reply = { body: content('hi') + DONE };

async function failure(iter: AsyncIterable<LLMChunk>): Promise<ProviderError> {
	try {
		await collect(iter);
	} catch (error) {
		assert.ok(error instanceof ProviderError, `expected a ProviderError, got ${String(error)}`);
		return error;
	}
	assert.fail('expected the stream to fail');
}

test('a credential function is asked for on every request, so a refreshed token is used', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	const tokens = ['t1', 't2'];
	const p = createOpenAICompatibleProvider({ baseUrl: BASE, apiKey: () => tokens.shift(), fetch, env: {} });
	await collect(p.stream(request, signal()));
	await collect(p.stream(request, signal()));
	assert.deepStrictEqual(
		calls.map((c) => c.headers.authorization),
		['Bearer t1', 'Bearer t2']
	);
});

test('a credential function may be async, and one that returns nothing means no authorization header', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	const answers = ['async-token', undefined];
	const p = createOpenAICompatibleProvider({ baseUrl: BASE, apiKey: async () => answers.shift(), fetch, env: {} });
	await collect(p.stream(request, signal()));
	await collect(p.stream(request, signal()));
	assert.strictEqual(calls[0].headers.authorization, 'Bearer async-token');
	assert.strictEqual('authorization' in calls[1].headers, false);
});

test('a credential function that throws a ProviderError reports it and sends nothing', async () => {
	const { fetch, calls } = mockFetch([DONE]);
	const p = createOpenAICompatibleProvider({
		baseUrl: BASE,
		apiKey: () => {
			throw new ProviderError('authentication', 'Sign in to use Mittr.');
		},
		fetch,
		env: {},
	});
	const error = await failure(p.stream(request, signal()));
	assert.strictEqual(error.category, 'authentication');
	assert.strictEqual(error.message, 'Sign in to use Mittr.');
	assert.strictEqual(calls.length, 0);
});

test('a 401 is renewed once and the request is sent again with the new credential', async () => {
	const { fetch, calls } = sequenceFetch([unauthorized, ok]);
	let token = 'old-token';
	let renewals = 0;
	const rejected: Array<string | undefined> = [];
	const p = createOpenAICompatibleProvider({
		baseUrl: BASE,
		apiKey: () => token,
		onUnauthorized: async (credential) => {
			rejected.push(credential);
			renewals++;
			token = 'new-token';
			return true;
		},
		fetch,
		env: {},
	});
	assert.deepStrictEqual(await collect(p.stream(request, signal())), [{ type: 'text', text: 'hi' }, { type: 'done' }]);
	assert.strictEqual(renewals, 1);
	assert.deepStrictEqual(rejected, ['old-token']);
	assert.deepStrictEqual(
		calls.map((c) => c.authorization),
		['Bearer old-token', 'Bearer new-token']
	);
});

test('a renewal that throws a ProviderError is reported instead of the 401', async () => {
	const { fetch, calls } = sequenceFetch([unauthorized, ok]);
	const p = createOpenAICompatibleProvider({
		baseUrl: BASE,
		apiKey: 'tok',
		onUnauthorized: async () => {
			throw new ProviderError('network', 'Could not reach Mittr to renew the sign-in.');
		},
		fetch,
		env: {},
	});
	const error = await failure(p.stream(request, signal()));
	assert.strictEqual(error.category, 'network');
	assert.strictEqual(calls.length, 1);
});

test('a second 401 is reported as authentication and is not renewed again', async () => {
	const { fetch, calls } = sequenceFetch([unauthorized]);
	let renewals = 0;
	const p = createOpenAICompatibleProvider({
		baseUrl: BASE,
		apiKey: 'tok',
		onUnauthorized: async () => {
			renewals++;
			return true;
		},
		fetch,
		env: {},
	});
	const error = await failure(p.stream(request, signal()));
	assert.strictEqual(error.category, 'authentication');
	assert.strictEqual(error.status, 401);
	assert.strictEqual(renewals, 1);
	assert.strictEqual(calls.length, 2);
});

test('when renewing reports failure the 401 is reported and nothing more is sent', async () => {
	const { fetch, calls } = sequenceFetch([unauthorized, ok]);
	const p = createOpenAICompatibleProvider({ baseUrl: BASE, apiKey: 'tok', onUnauthorized: async () => false, fetch, env: {} });
	const error = await failure(p.stream(request, signal()));
	assert.strictEqual(error.category, 'authentication');
	assert.strictEqual(calls.length, 1);
});

test('a 401 with no way to renew is reported without a second request', async () => {
	const { fetch, calls } = sequenceFetch([unauthorized, ok]);
	const error = await failure(provider(fetch).stream(request, signal()));
	assert.strictEqual(error.category, 'authentication');
	assert.strictEqual(calls.length, 1);
});

test('other failures are not renewed', async () => {
	const { fetch, calls } = sequenceFetch([{ status: 500, body: '{}' }, ok]);
	let renewals = 0;
	const p = provider(fetch, {
		onUnauthorized: async () => {
			renewals++;
			return true;
		},
	});
	const error = await failure(p.stream(request, signal()));
	assert.strictEqual(error.category, 'server');
	assert.strictEqual(renewals, 0);
	assert.strictEqual(calls.length, 1);
});

test('a quota code is rate limit whatever the status is, keeps the code, and is not renewed', async () => {
	const body = JSON.stringify({ error: { code: 'llm_quota_exhausted', message: 'Weekly quota used up' } });
	for (const status of [402, 403, 500]) {
		const { fetch, calls } = sequenceFetch([{ status, body }, ok]);
		const error = await failure(
			provider(fetch, { onUnauthorized: async () => true }).stream(request, signal())
		);
		assert.strictEqual(error.category, 'rate_limit', `status ${status}`);
		assert.strictEqual(error.code, 'llm_quota_exhausted');
		assert.strictEqual(error.status, status);
		assert.match(error.message, /Weekly quota used up/);
		assert.strictEqual(calls.length, 1, `status ${status} must not be sent again`);
	}
});

test('a quota code inside the stream is rate limit and keeps the code', async () => {
	const frame = `data: ${JSON.stringify({ error: { code: 'llm_quota_exhausted', message: 'Weekly quota used up' } })}\n\n`;
	const { fetch } = mockFetch([content('par'), frame]);
	const seen: LLMChunk[] = [];
	let error: unknown;
	try {
		for await (const c of provider(fetch).stream(request, signal())) {
			seen.push(c);
		}
	} catch (e) {
		error = e;
	}
	assert.ok(error instanceof ProviderError);
	assert.strictEqual(error.category, 'rate_limit');
	assert.strictEqual(error.code, 'llm_quota_exhausted');
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'par' }]);
});

test('the entitlement code on a 403 is authentication and keeps the code', async () => {
	const body = JSON.stringify({ error: { code: 'desktop_entitlement_required', message: 'Not allowed' } });
	const { fetch } = sequenceFetch([{ status: 403, body }]);
	const error = await failure(provider(fetch).stream(request, signal()));
	assert.strictEqual(error.category, 'authentication');
	assert.strictEqual(error.code, 'desktop_entitlement_required');
	assert.strictEqual(error.status, 403);
});

test('a withdrawn model code is kept on the error so the host can reload the catalog', async () => {
	const body = JSON.stringify({ error: { code: 'agent_not_granted', message: 'Model withdrawn' } });
	const { fetch } = sequenceFetch([{ status: 403, body }]);
	const error = await failure(provider(fetch).stream(request, signal()));
	assert.strictEqual(error.code, 'agent_not_granted');
});

test('retry-after headers are kept on the error and nothing waits or retries by itself', async () => {
	const { fetch, calls } = sequenceFetch([{ status: 429, headers: { 'retry-after': '7' }, body: '{}' }]);
	const error = await failure(provider(fetch).stream(request, signal()));
	assert.strictEqual(error.category, 'rate_limit');
	assert.strictEqual(error.retryAfterMs, 7000);
	assert.strictEqual(calls.length, 1);

	const withMs = sequenceFetch([{ status: 503, headers: { 'retry-after-ms': '250', 'retry-after': '9' }, body: '{}' }]);
	assert.strictEqual((await failure(provider(withMs.fetch).stream(request, signal()))).retryAfterMs, 250);

	const none = sequenceFetch([{ status: 500, body: '{}' }]);
	assert.strictEqual((await failure(provider(none.fetch).stream(request, signal()))).retryAfterMs, undefined);
});

test('a token that changed during the turn is removed from the error, and so is the one before it', async () => {
	const first = 'tok-first-AAAA';
	const second = 'tok-second-BBBB';
	const { fetch } = sequenceFetch([
		{ status: 401, body: JSON.stringify({ error: { message: `bad ${first}` } }) },
		{ status: 500, body: JSON.stringify({ error: { message: `broke ${second} after ${first}` } }) },
	]);
	let token = first;
	const p = createOpenAICompatibleProvider({
		baseUrl: BASE,
		apiKey: () => token,
		onUnauthorized: async () => {
			token = second;
			return true;
		},
		fetch,
		env: {},
	});
	const error = await failure(p.stream(request, signal()));
	assert.ok(!error.message.includes(first), error.message);
	assert.ok(!error.message.includes(second), error.message);
	assert.match(error.message, /broke/);
});

test('a token in a thrown network error is removed from the message', async () => {
	const token = 'tok-network-CCCC';
	const fetchFn = async (): Promise<Response> => {
		throw new TypeError(`connect failed with ${token}`);
	};
	const p = createOpenAICompatibleProvider({ baseUrl: BASE, apiKey: () => token, fetch: fetchFn, env: {} });
	const error = await failure(p.stream(request, signal()));
	assert.strictEqual(error.category, 'network');
	assert.ok(!error.message.includes(token), error.message);
});

test('a reply that ends with finish reason length yields its text, then one done marked truncated', async () => {
	const { fetch } = mockFetch([content('Half of an ans'), chunk({}, 'length'), DONE]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'Half of an ans' },
		{ type: 'done', truncated: true },
	]);
});

test('finish reason length without a done marker is still reported as truncated', async () => {
	const { fetch } = mockFetch([content('cut'), chunk({}, 'length')]);
	assert.deepStrictEqual(await collect(provider(fetch).stream(request, signal())), [
		{ type: 'text', text: 'cut' },
		{ type: 'done', truncated: true },
	]);
});

test('a normal finish is not marked truncated', async () => {
	const { fetch } = mockFetch([content('whole'), chunk({}, 'stop'), DONE]);
	const chunks = await collect(provider(fetch).stream(request, signal()));
	assert.deepStrictEqual(chunks[chunks.length - 1], { type: 'done' });
	assert.strictEqual('truncated' in chunks[chunks.length - 1], false);
});
