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
