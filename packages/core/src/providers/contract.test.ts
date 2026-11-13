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
}

const anthropicDelta = (text: string) =>
	`event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`;
const openaiDelta = (text: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;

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
	},
	{
		name: 'openai-compatible',
		create: (fetch) => createOpenAICompatibleProvider({ baseUrl: 'https://api.example.com/v1', apiKey: KEY, fetch, env: {} }),
		happy: [openaiDelta('Hel'), openaiDelta('lo'), 'data: [DONE]\n\n'],
		streamError: [openaiDelta('Hel'), `data: ${JSON.stringify({ error: { type: 'server_error', message: `boom ${KEY}` } })}\n\n`],
		httpErrorBody: JSON.stringify({ error: { message: `bad key ${KEY}` } }),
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
