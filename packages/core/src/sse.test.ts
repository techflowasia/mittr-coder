import * as assert from 'node:assert';
import { test } from 'node:test';
import { parseSse, type SseEvent } from './sse';

async function* bytes(parts: Array<string | Uint8Array>): AsyncGenerator<Uint8Array> {
	const enc = new TextEncoder();
	for (const p of parts) {
		yield typeof p === 'string' ? enc.encode(p) : p;
	}
}

async function parse(parts: Array<string | Uint8Array>): Promise<SseEvent[]> {
	const out: SseEvent[] = [];
	for await (const e of parseSse(bytes(parts))) {
		out.push(e);
	}
	return out;
}

test('parses events with and without an event name', async () => {
	const events = await parse(['event: ping\ndata: {"a":1}\n\ndata: plain\n\n']);
	assert.deepStrictEqual(events, [{ event: 'ping', data: '{"a":1}' }, { data: 'plain' }]);
});

test('an event split across reads parses the same as unsplit', async () => {
	const whole = 'event: x\ndata: hello world\n\n';
	for (let i = 1; i < whole.length; i++) {
		const events = await parse([whole.slice(0, i), whole.slice(i)]);
		assert.deepStrictEqual(events, [{ event: 'x', data: 'hello world' }], `split at ${i}`);
	}
});

test('a multi-byte character split across reads survives', async () => {
	const bytesAll = new TextEncoder().encode('data: สวัสดี 👋\n\n');
	for (let i = 1; i < bytesAll.length; i++) {
		const events = await parse([bytesAll.slice(0, i), bytesAll.slice(i)]);
		assert.deepStrictEqual(events, [{ data: 'สวัสดี 👋' }], `split at byte ${i}`);
	}
});

test('accepts CRLF and lone CR, including a CRLF split across reads', async () => {
	assert.deepStrictEqual(await parse(['data: a\r\n\r\ndata: b\r\r']), [{ data: 'a' }, { data: 'b' }]);
	assert.deepStrictEqual(await parse(['data: a\r', '\n\r', '\n']), [{ data: 'a' }]);
});

test('ignores comment lines and unknown fields', async () => {
	const events = await parse([': keep-alive\nid: 7\nretry: 100\nfoo: bar\ndata: x\n\n']);
	assert.deepStrictEqual(events, [{ data: 'x' }]);
});

test('joins multi-line data with newlines', async () => {
	assert.deepStrictEqual(await parse(['data: one\ndata: two\n\n']), [{ data: 'one\ntwo' }]);
});

test('strips only one leading space from a value', async () => {
	assert.deepStrictEqual(await parse(['data:  two spaces\ndata:nospace\n\n']), [{ data: ' two spaces\nnospace' }]);
});

test('drops an unfinished event at the end of the stream', async () => {
	assert.deepStrictEqual(await parse(['data: done\n\ndata: unfinished']), [{ data: 'done' }]);
});

test('a blank line with no data dispatches nothing', async () => {
	assert.deepStrictEqual(await parse(['event: only-name\n\n']), []);
});
