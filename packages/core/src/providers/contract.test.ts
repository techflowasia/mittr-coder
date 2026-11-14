import * as assert from 'node:assert';
import { test } from 'node:test';
import type { FetchFn } from '../fetch';
import type { ProviderError } from '../errors';
import type { LLMChunk, LLMProvider } from '../provider';
import { mockFetch, mockFetchNetworkError } from '../testing';
import { createAnthropicProvider } from './anthropic';
import { createOpenAICompatibleProvider } from './openai-compatible';

const KEY = 'sk-contract-secret-789';

interface Adapter {
	name: string;
	create(fetchFn: FetchFn): LLMProvider;
	/** Raw SSE bytes for a reply "Hel" + "lo" that ends normally. */
	happy: string[];
	/** Raw SSE bytes: "Hel", then an in-stream error that echoes the key. */
	streamError: string[];
	/** JSON body for an HTTP 401 whose message echoes the key. */
	httpErrorBody: string;
	/** Raw SSE bytes: the text "Let me check", then a call to get_weather whose input arrives in two fragments. */
	toolReply: string[];
}

const anthropicDelta = (text: string) =>
	`event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`;
const openaiDelta = (text: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
const anthropicEvent = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
const openaiToolFragment = (tool_calls: unknown, finish: string | null = null) =>
	`data: ${JSON.stringify({ choices: [{ delta: { tool_calls }, finish_reason: finish }] })}\n\n`;

const adapters: Adapter[] = [
	{
		name: 'anthropic',
		create: (fetch) => createAnthropicProvider({ apiKey: KEY, fetch, env: {} }),
		happy: [anthropicDelta('Hel'), anthropicDelta('lo'), 'event: message_stop\ndata: {"type":"message_stop"}\n\n'],
		streamError: [
			anthropicDelta('Hel'),
			`event: error\ndata: ${JSON.stringify({ type: 'error', error: { type: 'api_error', message: `boom ${KEY}` } })}\n\n`,
		],
		httpErrorBody: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: `bad key ${KEY}` } }),
		toolReply: [
			anthropicDelta('Let me check'),
			anthropicEvent('content_block_start', { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 'c1', name: 'get_weather', input: {} } }),
			anthropicEvent('content_block_delta', { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"city":' } }),
			anthropicEvent('content_block_delta', { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '"Bangkok"}' } }),
			anthropicEvent('content_block_stop', { type: 'content_block_stop', index: 1 }),
			anthropicEvent('message_delta', { type: 'message_delta', delta: { stop_reason: 'tool_use' } }),
			'event: message_stop\ndata: {"type":"message_stop"}\n\n',
		],
	},
	{
		name: 'openai-compatible',
		create: (fetch) => createOpenAICompatibleProvider({ baseUrl: 'https://api.example.com/v1', apiKey: KEY, fetch, env: {} }),
		happy: [openaiDelta('Hel'), openaiDelta('lo'), 'data: [DONE]\n\n'],
		streamError: [openaiDelta('Hel'), `data: ${JSON.stringify({ error: { type: 'server_error', message: `boom ${KEY}` } })}\n\n`],
		httpErrorBody: JSON.stringify({ error: { message: `bad key ${KEY}` } }),
		toolReply: [
			openaiDelta('Let me check'),
			openaiToolFragment([{ index: 0, id: 'c1', type: 'function', function: { name: 'get_weather', arguments: '{"city":' } }]),
			openaiToolFragment([{ index: 0, function: { arguments: '"Bangkok"}' } }]),
			openaiToolFragment([], 'tool_calls'),
			'data: [DONE]\n\n',
		],
	},
];

const request = { model: 'm1', messages: [{ id: '1', role: 'user' as const, content: 'Hi' }] };

async function collect(iter: AsyncIterable<LLMChunk>): Promise<LLMChunk[]> {
	const out: LLMChunk[] = [];
	for await (const c of iter) {
		out.push(c);
	}
	return out;
}

for (const a of adapters) {
	test(`[${a.name}] contract: text in order, then exactly one done, nothing after`, async () => {
		const chunks = await collect(a.create(mockFetch(a.happy).fetch).stream(request, new AbortController().signal));
		assert.deepStrictEqual(chunks, [
			{ type: 'text', text: 'Hel' },
			{ type: 'text', text: 'lo' },
			{ type: 'done' },
		]);
		assert.strictEqual(chunks.filter((c) => c.type === 'done').length, 1);
	});

	test(`[${a.name}] contract: the API key never appears in any reported error`, async () => {
		const failures: Array<() => Promise<unknown>> = [
			() => collect(a.create(mockFetch([a.httpErrorBody], { status: 401 }).fetch).stream(request, new AbortController().signal)),
			() => collect(a.create(mockFetch(a.streamError).fetch).stream(request, new AbortController().signal)),
			() => collect(a.create(mockFetchNetworkError(`unreachable, key=${KEY}`).fetch).stream(request, new AbortController().signal)),
		];
		for (const run of failures) {
			await assert.rejects(run, (e: ProviderError) => {
				assert.ok(!e.message.includes(KEY), `leaked key in: ${e.message}`);
				assert.strictEqual(e.cause, undefined, 'raw cause could carry the key');
				assert.ok(!JSON.stringify(e, Object.getOwnPropertyNames(e)).includes(KEY), 'key found when serializing the whole error');
				return true;
			});
		}
	});
}

const weatherTool = { name: 'get_weather', description: 'Get weather', inputSchema: { type: 'object', properties: { city: { type: 'string' } } } };

for (const a of adapters) {
	test(`[${a.name}] contract: a tool call arrives complete, between the text and one done`, async () => {
		const chunks = await collect(
			a.create(mockFetch(a.toolReply).fetch).stream({ ...request, tools: [weatherTool] }, new AbortController().signal)
		);
		assert.deepStrictEqual(chunks, [
			{ type: 'text', text: 'Let me check' },
			{ type: 'tool_call', call: { id: 'c1', name: 'get_weather', input: { city: 'Bangkok' } } },
			{ type: 'done' },
		]);
	});

	test(`[${a.name}] contract: a call in history and its result are matched by the same id in the request`, async () => {
		const { fetch, calls } = mockFetch(a.happy);
		await collect(
			a.create(fetch).stream(
				{
					model: 'm1',
					tools: [weatherTool],
					messages: [
						{ id: '1', role: 'user', content: 'Weather?' },
						{ id: '2', role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'get_weather', input: { city: 'Bangkok' } }] },
						{ id: '3', role: 'tool', callId: 'c1', ok: true, content: '32C' },
					],
				},
				new AbortController().signal
			)
		);
		const body = JSON.stringify(calls[0].body);
		assert.strictEqual(body.split('"c1"').length - 1, 2, `the id should appear once on the call and once on the result: ${body}`);
		assert.ok(body.includes('get_weather') && body.includes('32C'));
	});

	test(`[${a.name}] contract: the API key does not leak into a tool request either`, async () => {
		const { fetch, calls } = mockFetch(a.happy);
		await collect(a.create(fetch).stream({ ...request, tools: [weatherTool] }, new AbortController().signal));
		assert.ok(!JSON.stringify(calls[0].body).includes(KEY), 'the key belongs in a header only');
	});
}
