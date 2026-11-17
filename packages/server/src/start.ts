import { serve } from '@hono/node-server';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { createApp } from './app';
import { Broadcaster } from './broadcast';
import { AttemptLimiter, createToken } from './token';

export interface StartOptions {
	/** Gives a message to the controller (`controller.handle`). */
	handle: (message: unknown) => Promise<void>;
	/** The panel the controller was built with. */
	broadcaster: Broadcaster;
	/** A port to listen on; random when not given. The address is always 127.0.0.1. */
	port?: number;
	/** A folder holding `index.html`, `index.js` and `index.css`. Without it a built-in page is served. */
	staticDir?: string;
	/** Lines for the operator. Never a token or a message body. */
	log?: (line: string) => void;
	/** For tests: the failure counter's clock and limits. */
	limiter?: AttemptLimiter;
}

export interface RunningServer {
	/** `http://127.0.0.1:PORT/#token=TOKEN`. Shown to the user once; the fragment is never sent to a server or a log. */
	url: string;
	port: number;
	token: string;
	/** Ends the event streams and stops listening. */
	close(): Promise<void>;
}

const KEEP_ALIVE_MS = 15_000;

/** Starts the server on 127.0.0.1 only. */
export async function startServer(options: StartOptions): Promise<RunningServer> {
	const token = createToken();
	let port = 0;
	const app = createApp({
		token,
		port: () => port,
		handle: options.handle,
		broadcaster: options.broadcaster,
		limiter: options.limiter ?? new AttemptLimiter(),
		...(options.staticDir ? { staticDir: options.staticDir } : {}),
		...(options.log ? { log: options.log } : {}),
	});
	const server = serve({ fetch: app.fetch, port: options.port ?? 0, hostname: '127.0.0.1' }) as Server;
	await new Promise<void>((resolve, reject) => {
		server.once('listening', resolve);
		server.once('error', reject);
	});
	const address = server.address() as AddressInfo;
	if (address.address !== '127.0.0.1') {
		server.close();
		throw new Error('The server did not bind to the loopback address.');
	}
	port = address.port;
	const keepAlive = setInterval(() => options.broadcaster.keepAlive(), KEEP_ALIVE_MS);
	keepAlive.unref();
	let closing: Promise<void> | undefined;
	return {
		url: `http://127.0.0.1:${port}/#token=${token}`,
		port,
		token,
		close: () => {
			closing ??= new Promise<void>((resolve) => {
				clearInterval(keepAlive);
				options.broadcaster.closeAll();
				server.close(() => resolve());
				server.closeIdleConnections();
				// Connections still open after a moment are cut, so stopping never waits on a client.
				setTimeout(() => server.closeAllConnections(), 500).unref();
			});
			return closing;
		},
	};
}
