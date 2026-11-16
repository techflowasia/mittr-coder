import * as fs from 'fs';
import * as path from 'path';
import { USAGE, parseArgs } from './args';
import { loadConfig } from './config';
import { INTERRUPTED, StdinLines, type LineSource } from './lines';
import { configDir } from './paths';
import type { Environment } from './paths';
import { Repl, isYes } from './repl';
import { createSession } from './session';
import { stripControl } from './sanitize';
import { resolveTrust } from './trust';

/** What the command needs from the process, so it can be run and tested without a real one. */
export interface Io {
	stdin: NodeJS.ReadableStream & { isTTY?: boolean };
	stdout: NodeJS.WritableStream & { isTTY?: boolean };
	stderr: NodeJS.WritableStream & { isTTY?: boolean };
	env: Environment;
	cwd: string;
	platform: string;
	version: string;
	/** Registers a handler for a signal; returns how to remove it. */
	onSignal(signal: 'SIGINT' | 'SIGTERM' | 'SIGHUP', handler: () => void): () => void;
	/** Ends the process at once (after a termination signal has been handled). */
	exit(code: number): void;
	home?: string;
	uid?: number;
}

/** Lines when nobody can be asked: always the end of input. */
class NoLines implements LineSource {
	async ask(): Promise<null> {
		return null;
	}
	interrupt(): void {}
	close(): void {}
}

async function readAll(stream: NodeJS.ReadableStream): Promise<string> {
	const chunks: string[] = [];
	stream.setEncoding?.('utf8');
	for await (const chunk of stream) {
		chunks.push(String(chunk));
	}
	return chunks.join('');
}

const say = (io: Io, text: string) => void io.stderr.write(`${text}\n`);

/** Runs the command and returns its exit code. */
export async function main(argv: readonly string[], io: Io): Promise<number> {
	const parsed = parseArgs(argv);
	if (!parsed.ok) {
		say(io, `mittr: ${parsed.message}\nRun mittr --help for usage.`);
		return 2;
	}
	const args = parsed.args;
	if (args.help) {
		io.stdout.write(`${USAGE}\n`);
		return 0;
	}
	if (args.version) {
		io.stdout.write(`mittr ${io.version}\n`);
		return 0;
	}
	if (io.platform === 'win32') {
		say(io, 'mittr is not supported on Windows yet (it needs macOS or Linux).');
		return 1;
	}

	const dir = configDir(io.env, io.home);
	const configFile = path.join(dir, 'config.json');
	const loaded = loadConfig(configFile, io.uid);
	if (!loaded.ok) {
		say(io, `mittr: ${loaded.message}`);
		return 1;
	}
	let folder: string;
	try {
		folder = fs.realpathSync(io.cwd);
	} catch {
		say(io, 'mittr: the current folder cannot be read.');
		return 1;
	}

	const interactive = args.prompt === undefined;
	const promptFromStdin = args.prompt === '-';
	// Somebody can be asked only at a terminal, or in an interactive session whose lines are piped in.
	const canAsk = interactive || (!promptFromStdin && io.stdin.isTTY === true);
	let prompt: string | undefined = args.prompt;
	if (promptFromStdin) {
		prompt = (await readAll(io.stdin)).trim();
		if (prompt === '') {
			say(io, 'mittr: no prompt was given on standard input.');
			return 2;
		}
	}

	let leaving: 'sigint' | 'signal' | undefined;
	let repl: Repl | undefined;
	let lines: LineSource = new NoLines();
	const infoIsTty = (args.prompt === undefined ? io.stdout.isTTY : io.stderr.isTTY) === true;
	const color = args.color !== false && !io.env.NO_COLOR && infoIsTty;
	const onSigint = () => {
		if (!repl) {
			return;
		}
		if (repl.interrupt()) {
			leaving = 'sigint';
			lines.close();
		} else if (!interactive && repl.busy) {
			leaving = 'sigint';
		}
	};
	if (canAsk) {
		lines = new StdinLines(io.stdin, io.stdout, io.stdin.isTTY === true && io.stdout.isTTY === true, onSigint);
	}
	const unsubscribers = [io.onSignal('SIGINT', onSigint)];

	try {
		const asked = io.stdin.isTTY === true && canAsk;
		const decision = await resolveTrust({
			folder,
			file: path.join(dir, 'trusted.json'),
			flag: args.trust,
			uid: io.uid,
			...(asked
				? {
						ask: async () => {
							const answer = await lines.ask(`Trust this folder (${stripControl(folder)})? Auto-approve, MCP servers and saved history apply only in trusted folders. [y/N] `);
							return typeof answer === 'string' && isYes(answer);
						},
					}
				: {}),
		});

		const session = createSession({
			env: io.env,
			cwd: folder,
			configFile,
			config: loaded.data,
			overrides: { ...(args.provider ? { provider: args.provider } : {}), ...(args.model ? { model: args.model } : {}) },
			trusted: decision.trusted,
			color,
			split: !interactive,
			out: { write: (s) => void io.stdout.write(s) },
			err: { write: (s) => void io.stderr.write(s) },
		});
		unsubscribers.push(
			io.onSignal('SIGTERM', () => void session.close().then(() => io.exit(143))),
			io.onSignal('SIGHUP', () => void session.close().then(() => io.exit(129)))
		);
		repl = new Repl({ controller: session.controller, renderer: session.renderer, lines, canAsk });
		session.attach(repl);
		if (decision.note) {
			session.renderer.info(decision.note);
		}
		await session.controller.handle({ type: 'ready' });
		if (args.mode) {
			await session.controller.handle({ type: 'set_mode', mode: args.mode });
		}

		let code = 0;
		if (interactive) {
			session.renderer.info(`mittr ${io.version} in ${folder}${decision.trusted ? '' : ' (not trusted)'}. Type /help for commands, /quit to leave.`);
			await repl.run(() => `${session.renderer.state?.mode ?? 'code'}> `);
			code = leaving === 'sigint' ? 130 : 0;
		} else {
			await repl.send(prompt as string);
			code = leaving === 'sigint' ? 130 : session.renderer.lastDone === 'completed' ? 0 : 1;
			session.renderer.endLine();
		}
		await session.close();
		return code;
	} finally {
		for (const off of unsubscribers) {
			off();
		}
		lines.close();
	}
}

export { INTERRUPTED };
