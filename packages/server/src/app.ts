import { Hono, type Context } from 'hono';
import { parseWebviewMessage } from '@mittr/protocol';
import type { Broadcaster } from './broadcast';
import { checkRequest } from './gate';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from './headers';
import { staticFor } from './static';
import { AttemptLimiter, bearerOf, tokenMatches } from './token';

/** The largest message body accepted. */
export const MAX_BODY_BYTES = 256 * 1024;

export interface AppOptions {
	token: string;
	/** The port the server is listening on; read on every request, because it is only known after listening. */
	port: () => number;
	/** Gives a message to the controller. */
	handle: (message: unknown) => Promise<void>;
	broadcaster: Broadcaster;
	limiter: AttemptLimiter;
	staticDir?: string;
	/** For errors inside the controller. Never given a message body or a token. */
	log?: (line: string) => void;
}

const text = (c: Context, status: 400 | 401 | 403 | 404 | 405 | 413 | 415 | 429 | 500, body: string) => c.text(body, status);

/** Reads a request body, but stops and says so when it is longer than `max` bytes. */
async function readLimited(request: Request, max: number): Promise<string | 'too_large'> {
	const declared = Number(request.headers.get('content-length'));
	if (Number.isFinite(declared) && declared > max) {
		return 'too_large';
	}
	if (!request.body) {
		return '';
	}
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) {
			break;
		}
		total += value.byteLength;
		if (total > max) {
			await reader.cancel();
			return 'too_large';
		}
		chunks.push(value);
	}
	return Buffer.concat(chunks).toString('utf8');
}

/** The routes and every check in front of them. */
export function createApp(options: AppOptions): Hono {
	const app = new Hono();

	// Outermost: the headers every response carries, including the refusals.
	app.use('*', async (c, next) => {
		await next();
		for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
			c.res.headers.set(name, value);
		}
	});

	// Who may even ask: the Host, Origin and fetch metadata a browser sends.
	app.use('*', async (c, next) => {
		const gate = checkRequest(
			{ host: c.req.header('host'), origin: c.req.header('origin'), secFetchSite: c.req.header('sec-fetch-site') },
			options.port()
		);
		if (!gate.ok) {
			return text(c, 403, 'Forbidden');
		}
		if (c.req.method === 'OPTIONS') {
			// No preflight is ever answered: a browser cannot make a cross-origin request that needs one.
			return text(c, 405, 'Method not allowed');
		}
		await next();
	});

	// The API needs the token, and is shut for a minute after too many wrong ones.
	app.use('/api/*', async (c, next) => {
		const given = bearerOf(c.req.header('authorization'));
		const right = tokenMatches(options.token, given);
		if (options.limiter.locked) {
			if (!right) {
				options.limiter.recordFailure();
			}
			return text(c, 429, 'Too many attempts');
		}
		if (!right) {
			options.limiter.recordFailure();
			return text(c, 401, 'Unauthorized');
		}
		await next();
	});

	const serveStatic = (c: Context) => {
		const answer = staticFor(new URL(c.req.url).pathname, options.staticDir);
		if (!answer) {
			return text(c, 404, 'Not found');
		}
		return new Response(answer.body as ConstructorParameters<typeof Response>[0], {
			headers: { 'Content-Type': answer.type, ...(answer.page ? { 'Content-Security-Policy': CONTENT_SECURITY_POLICY } : {}) },
		});
	};
	app.get('/', serveStatic);
	app.get('/index.html', serveStatic);
	app.get('/index.js', serveStatic);
	app.get('/index.css', serveStatic);

	app.get('/api/events', (c) => {
		const stream = options.broadcaster.subscribe();
		if (!stream) {
			return text(c, 429, 'Too many streams');
		}
		// The new stream is already listening when the controller sends the fresh snapshot.
		void options.handle({ type: 'ready' }).catch(() => options.log?.('the controller could not make a snapshot'));
		return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', Connection: 'keep-alive' } });
	});

	app.post('/api/message', async (c) => {
		if (!/^application\/json\s*(;.*)?$/i.test(c.req.header('content-type') ?? '')) {
			return text(c, 415, 'Unsupported media type');
		}
		const body = await readLimited(c.req.raw, MAX_BODY_BYTES);
		if (body === 'too_large') {
			return text(c, 413, 'Payload too large');
		}
		let raw: unknown;
		try {
			raw = JSON.parse(body);
		} catch {
			return text(c, 400, 'Bad request');
		}
		const message = parseWebviewMessage(raw);
		if (!message) {
			return text(c, 400, 'Bad request');
		}
		// The turn can take minutes; the caller is answered at once and watches the stream.
		void options.handle(message).catch(() => options.log?.('the controller failed while handling a message'));
		return c.json({}, 202);
	});

	// A known path with the wrong method, and everything else.
	for (const known of ['/', '/index.html', '/index.js', '/index.css', '/api/events', '/api/message']) {
		app.all(known, (c) => text(c, 405, 'Method not allowed'));
	}
	app.notFound((c) => text(c, 404, 'Not found'));
	app.onError((_error, c) => text(c, 500, 'Server error'));
	return app;
}
