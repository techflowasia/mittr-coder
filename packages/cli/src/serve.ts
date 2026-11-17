import { createNodeController, type ConfigData, type Environment, type Overrides, type ControllerDeps } from '@mittr/host';
import * as fs from 'fs';
import * as path from 'path';
import { Broadcaster, WEB_DIR, startServer, type RunningServer } from '@mittr/server';
import type { ModeId } from '@mittr/protocol';
import { stripControl } from './sanitize';

export interface ServeInput {
	env: Environment;
	/** The real path of the folder the session works in. */
	cwd: string;
	configFile: string;
	config: ConfigData;
	overrides: Overrides;
	trusted: boolean;
	mode?: ModeId;
	port?: number;
	/** The address line goes here, once. */
	out: { write(text: string): void };
	/** Everything else: notes and the few log lines (never a key, token or message body). */
	err: { write(text: string): void };
	/** Resolves with the signal that ends the run. */
	stopped: Promise<'SIGINT' | 'SIGTERM' | 'SIGHUP'>;
	/** Replaceable in tests (a fake provider, a fetch). */
	controllerOverrides?: Partial<ControllerDeps>;
	/** The folder the web page's files are in, when there is one. */
	staticDir?: string;
}

/** The folder of the built web page, or the words for the user when it is not built. */
export function webPage(dir: string = WEB_DIR): { staticDir?: string; note?: string } {
	return fs.existsSync(path.join(dir, 'index.html')) ? { staticDir: dir } : { note: 'mittr: the web page is not built (run pnpm run build); the address serves a notice page instead.' };
}

const line = (sink: { write(text: string): void }, text: string) => sink.write(`${stripControl(text)}\n`);

/** Runs the local server for one session until a signal arrives. Returns the exit code. */
export async function serve(input: ServeInput): Promise<number> {
	const broadcaster = new Broadcaster();
	const node = createNodeController({
		panel: broadcaster,
		env: input.env,
		cwd: input.cwd,
		configFile: input.configFile,
		config: input.config,
		overrides: input.overrides,
		trusted: input.trusted,
		say: (text) => line(input.err, text),
		...(input.controllerOverrides ? { controllerOverrides: input.controllerOverrides } : {}),
	});
	let server: RunningServer | undefined;
	const page = input.staticDir ? { staticDir: input.staticDir } : webPage();
	try {
		await node.controller.handle({ type: 'ready' });
		if (input.mode) {
			await node.controller.handle({ type: 'set_mode', mode: input.mode });
		}
		server = await startServer({
			handle: (message) => node.controller.handle(message),
			broadcaster,
			...(input.port ? { port: input.port } : {}),
			...(page.staticDir ? { staticDir: page.staticDir } : {}),
			log: (text) => line(input.err, `mittr: ${text}`),
		});
		input.out.write(`${server.url}\n`);
		if (page.note) {
			line(input.err, page.note);
		}
		line(input.err, 'mittr: the server listens on this computer only. The token is in the address above; do not share it.');
		const signal = await input.stopped;
		return signal === 'SIGINT' ? 130 : 0;
	} finally {
		await server?.close();
		await node.close();
	}
}
