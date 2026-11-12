import * as assert from 'node:assert';
import { test } from 'node:test';
import type { LLMChunk } from '../provider';
import { CollectingEventSink, FakeProvider, mockFetch } from './index';

async function collect(iter: AsyncIterable<LLMChunk>): Promise<LLMChunk[]> {
	const out: LLMChunk[] = [];
	for await (const c of iter) {
		out.push(c);
	}
	return out;
}

test('FakeProvider emits scripted chunks then done and records the request', async () => {
	const provider = new FakeProvider([{ text: 'Hel' }, { text: 'lo' }]);
	const chunks = await collect(provider.stream({ model: 'm', messages: [] }, new AbortController().signal));
	assert.deepStrictEqual(chunks, [
		{ type: 'text', text: 'Hel' },
		{ type: 'text', text: 'lo' },
		{ type: 'done' },
	]);
	assert.strictEqual(provider.requests.length, 1);
	assert.strictEqual(provider.requests[0].model, 'm');
});

test('FakeProvider stops with an abort error when aborted', async () => {
	const provider = new FakeProvider([{ text: 'Hel' }, { waitForAbort: true }]);
	const controller = new AbortController();
	const seen: LLMChunk[] = [];
	await assert.rejects(async () => {
		for await (const c of provider.stream({ model: 'm', messages: [] }, controller.signal)) {
			seen.push(c);
			controller.abort();
		}
	}, (e: Error) => e.name === 'AbortError');
	assert.deepStrictEqual(seen, [{ type: 'text', text: 'Hel' }]);
});

test('CollectingEventSink records events in order', () => {
	const sink = new CollectingEventSink();
	sink.emit({ type: 'message_delta', messageId: '1', text: 'a' });
	sink.emit({ type: 'done', reason: 'completed' });
	assert.deepStrictEqual(sink.types(), ['message_delta', 'done:completed']);
});

test('mockFetch streams the given chunks back unchanged and records the call', async () => {
	const { fetch, calls } = mockFetch(['ab', 'cd', 'ef']);
	const res = await fetch('https://x.test/y', { method: 'POST', headers: { 'X-Key': 'k' }, body: '{"a":1}' });
	const reader = res.body!.getReader();
	const parts: string[] = [];
	const decoder = new TextDecoder();
	for (;;) {
		const { done, value } = await reader.read();
		if (done) {
			break;
		}
		parts.push(decoder.decode(value));
	}
	assert.deepStrictEqual(parts, ['ab', 'cd', 'ef']);
	assert.strictEqual(calls[0].url, 'https://x.test/y');
	assert.strictEqual(calls[0].headers['x-key'], 'k');
	assert.deepStrictEqual(calls[0].body, { a: 1 });
});
