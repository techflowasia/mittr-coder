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
