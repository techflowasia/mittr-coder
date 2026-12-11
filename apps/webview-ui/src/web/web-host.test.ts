import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETRY_DELAYS_MS, createWebHost, tokenFrom, type WebEnv } from './web-host';

const TOKEN = 'abcDEF123_-abcDEF123_-abcDEF123_-abcDEF123_-xyz';
const enc = new TextEncoder();

/** A response whose body the test feeds piece by piece. */
function streaming(status = 200) {
	let controller!: ReadableStreamDefaultController<Uint8Array>;
	const body = new ReadableStream<Uint8Array>({ start: (c) => (controller = c) });
	return { response: new Response(status === 200 ? body : null, { status }), push: (text: string) => controller.enqueue(enc.encode(text)), end: () => controller.close(), fail: () => controller.error(new Error('cut')) };
}

function rig(options: { hash?: string; storage?: WebEnv['storage'] } = {}) {
	const delivered: unknown[] = [];
	const replaced: string[] = [];
	const timers: Array<{ fn: () => void; ms: number; id: number }> = [];
	let next = 1;
	const calls: Array<{ url: string; init?: RequestInit }> = [];
	const queue: Array<Response | Error> = [];
	const env: WebEnv = {
		location: { hash: options.hash ?? `#token=${TOKEN}`, pathname: '/', search: '' },
		history: { replaceState: (_s, _u, url) => void replaced.push(url) },
		fetch: (async (url: string, init?: RequestInit) => {
			calls.push({ url, ...(init ? { init } : {}) });
			const item = queue.shift() ?? new Response('{}', { status: 202 });
			if (item instanceof Error) {
				throw item;
			}
			return item;
		}) as typeof fetch,
		...(options.storage ? { storage: options.storage } : {}),
		deliver: (m) => void delivered.push(m),
		setTimeout: (fn, ms) => {
			const id = next++;
			timers.push({ fn, ms, id });
			return id;
		},
		clearTimeout: (id) => {
			const i = timers.findIndex((t) => t.id === id);
			if (i >= 0) {
				timers.splice(i, 1);
			}
		},
	};
	const flush = () => new Promise((r) => setTimeout(r, 0));
	return { env, delivered, replaced, timers, calls, queue, flush };
}

afterEach(() => vi.restoreAllMocks());

describe('the token', () => {
	it('is read from the fragment only in the exact form', () => {
		expect(tokenFrom(`#token=${TOKEN}`)).toBe(TOKEN);
		for (const bad of ['', '#', '#token=', '#token=a b', '#token=a&x=1', '#x=token=abc', '?token=abc', '#token=abc#token=def']) {
			expect(tokenFrom(bad)).toBeUndefined();
		}
	});

	it('is removed from the address at once and sent only as a header', async () => {
		const r = rig();
		const stream = streaming();
		r.queue.push(stream.response);
		const host = createWebHost(r.env);
		expect(r.replaced).toEqual(['/']);
		host.start();
		await r.flush();
		expect(r.calls[0].url).toBe('/api/events');
		expect((r.calls[0].init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
		expect(r.calls.map((c) => c.url).join('')).not.toContain(TOKEN);
		host.stop();
	});

	it('a page opened without a token is refused at once and makes no call', async () => {
		const r = rig({ hash: '' });
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		expect(host.connection()).toBe('refused');
		expect(r.calls).toEqual([]);
		expect(r.replaced).toEqual([]);
	});
});

describe('what the host supports', () => {
	it('offers the @ picker and the / picker but not the active file or selection, and uses words for setup', () => {
		const host = createWebHost(rig().env);
		expect(host.features).toEqual({ attachments: false, mentions: true, skills: true, editorSetup: false, settings: false });
	});
});

describe('the stream', () => {
	it('delivers every data line in order, even when a line is split across chunks, and drops a bad one', async () => {
		const r = rig();
		const s = streaming();
		r.queue.push(s.response);
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		expect(host.connection()).toBe('connected');
		s.push('data: {"type":"snapshot","n":1}\n\n: keep-alive\n\ndata: {"type":"ev');
		await r.flush();
		s.push('ent","n":2}\n\ndata: not json\n\ndata: {"type":"state","n":3}\n\n');
		await r.flush();
		expect(r.delivered).toEqual([
			{ type: 'snapshot', n: 1 },
			{ type: 'event', n: 2 },
			{ type: 'state', n: 3 },
		]);
		host.stop();
	});

	it('sends messages with the header and the JSON body', async () => {
		const r = rig();
		r.queue.push(streaming().response);
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		host.post({ type: 'send', text: 'hi' });
		await r.flush();
		const call = r.calls[1];
		expect(call.url).toBe('/api/message');
		expect(call.init?.method).toBe('POST');
		expect(call.init?.body).toBe(JSON.stringify({ type: 'send', text: 'hi' }));
		expect((call.init?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
		expect((call.init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
		host.stop();
	});
});

describe('reconnecting and refusals', () => {
	it('waits 1, 2, 4, 8 and then 10 seconds, and starts again after a success', async () => {
		const r = rig();
		const host = createWebHost(r.env);
		for (let i = 0; i < 6; i++) {
			r.queue.push(new Error('down'));
		}
		const s = streaming();
		r.queue.push(s.response);
		host.start();
		const seen: number[] = [];
		for (let i = 0; i < 6; i++) {
			await r.flush();
			expect(host.connection()).toBe('reconnecting');
			const timer = r.timers.shift()!;
			seen.push(timer.ms);
			timer.fn();
		}
		expect(seen).toEqual([1000, 2000, 4000, 8000, 10_000, 10_000]);
		expect(RETRY_DELAYS_MS.at(-1)).toBe(10_000);
		await r.flush();
		expect(host.connection()).toBe('connected');
		s.end();
		await r.flush();
		expect(host.connection()).toBe('reconnecting');
		expect(r.timers.shift()!.ms).toBe(1000);
		host.stop();
	});

	it('a stream that ends or fails is opened again, and each snapshot is delivered', async () => {
		const r = rig();
		const first = streaming();
		const second = streaming();
		r.queue.push(first.response, second.response);
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		first.push('data: {"type":"snapshot","n":1}\n\n');
		first.fail();
		await r.flush();
		r.timers.shift()!.fn();
		await r.flush();
		second.push('data: {"type":"snapshot","n":2}\n\n');
		await r.flush();
		expect(host.connection()).toBe('connected');
		expect(r.delivered).toEqual([
			{ type: 'snapshot', n: 1 },
			{ type: 'snapshot', n: 2 },
		]);
		host.stop();
	});

	it('401 is refused and 429 is locked, and neither is retried', async () => {
		for (const [status, state] of [[401, 'refused'], [429, 'locked']] as const) {
			const r = rig();
			r.queue.push(new Response(null, { status }));
			const host = createWebHost(r.env);
			const states: string[] = [];
			host.onConnection((s) => states.push(s));
			host.start();
			await r.flush();
			expect(host.connection()).toBe(state);
			expect(r.timers).toEqual([]);
			expect(r.calls).toHaveLength(1);
			expect(states.at(-1)).toBe(state);
		}
	});

	it('another failure status is retried', async () => {
		const r = rig();
		r.queue.push(new Response(null, { status: 500 }));
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		expect(host.connection()).toBe('reconnecting');
		expect(r.timers).toHaveLength(1);
		host.stop();
	});

	it('a message is not sent while not connected, and nothing is queued for later', async () => {
		const r = rig();
		r.queue.push(new Error('down'));
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		host.post({ type: 'approval_response', id: 'a', decision: 'approve' });
		await r.flush();
		expect(r.calls.filter((c) => c.url === '/api/message')).toEqual([]);
		const s = streaming();
		r.queue.push(s.response);
		r.timers.shift()!.fn();
		await r.flush();
		expect(r.calls.filter((c) => c.url === '/api/message')).toEqual([]);
		host.stop();
	});

	it('a refusal on a message call ends the page the same way, and stop ends retrying', async () => {
		const r = rig();
		r.queue.push(streaming().response, new Response(null, { status: 401 }));
		const host = createWebHost(r.env);
		host.start();
		await r.flush();
		host.post({ type: 'stop' });
		await r.flush();
		expect(host.connection()).toBe('refused');
		const r2 = rig();
		r2.queue.push(new Error('down'));
		const h2 = createWebHost(r2.env);
		h2.start();
		await r2.flush();
		h2.stop();
		expect(r2.timers).toEqual([]);
	});
});

describe('what the browser keeps', () => {
	it('keeps only the draft, and nothing from the conversation, the key or the token', async () => {
		const store = new Map<string, string>();
		const r = rig({ storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) } });
		const host = createWebHost(r.env);
		host.setState({ draft: 'half typed', token: TOKEN, transcript: ['secret'] });
		expect(host.getState()).toEqual({ draft: 'half typed' });
		expect([...store.values()].join('')).not.toContain(TOKEN);
		expect([...store.values()].join('')).not.toContain('secret');
		expect([...store.keys()]).toEqual(['mittr.draft']);
	});

	it('falls back to memory when storage throws', () => {
		const r = rig({ storage: { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } });
		const host = createWebHost(r.env);
		expect(host.getState()).toBeUndefined();
		host.setState({ draft: 'kept' });
		expect(host.getState()).toEqual({ draft: 'kept' });
	});
});
