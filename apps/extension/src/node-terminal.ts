import { spawn } from 'child_process';
import * as fsp from 'fs/promises';
import { StringDecoder } from 'string_decoder';
import { TerminalError, type RunOptions, type RunResult, type TerminalPort } from '@mittr/core';

/** Most characters of output kept while a command runs; earlier ones are dropped and counted. */
export const OUTPUT_TAIL_CHARS = 1_000_000;
/** After asking a command to stop, how long it has before it is killed. */
const KILL_GRACE_MS = 2_000;
/** After the shell has exited, how long output pipes held open by something it started are waited for. */
const CLOSE_WAIT_MS = 1_000;

const ALLOWED = new Set(['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'TZ', 'TMPDIR']);

/**
 * The environment a command gets: built from nothing, with only a short list of harmless variables copied from
 * `source`. API keys, tokens, and everything else in the editor's environment are left out. Names cannot be
 * listed one by one (`NPM_TOKEN`, `AWS_*`, `GITHUB_TOKEN`, the provider's own), so this is an allow-list.
 */
export function commandEnvironment(source: NodeJS.ProcessEnv): Record<string, string> {
	const env: Record<string, string> = {};
	for (const [name, value] of Object.entries(source)) {
		if (value !== undefined && (ALLOWED.has(name) || name.startsWith('LC_'))) {
			env[name] = value;
		}
	}
	env.TERM = 'dumb';
	env.NO_COLOR = '1';
	env.CI = '1';
	return env;
}

/**
 * Runs a shell command as a child process of the extension host, in its own process group so that stopping it
 * stops everything it started. Only macOS and Linux are supported: it needs `/bin/sh` and process groups.
 */
export class NodeTerminal implements TerminalPort {
	constructor(
		private readonly root: string,
		private readonly source: NodeJS.ProcessEnv = process.env
	) {}

	async run(command: string, options: RunOptions): Promise<RunResult> {
		const cwd = options.cwd ?? this.root;
		try {
			if (!(await fsp.stat(cwd)).isDirectory()) {
				throw new Error('not a folder');
			}
		} catch {
			throw new TerminalError('No workspace is open.');
		}
		if (options.signal.aborted) {
			return { exitCode: null, output: '', omitted: 0, timedOut: false, cancelled: true };
		}
		return new Promise<RunResult>((resolve, reject) => {
			const child = spawn('/bin/sh', ['-c', command], {
				cwd,
				env: commandEnvironment(this.source),
				stdio: ['ignore', 'pipe', 'pipe'],
				detached: true,
			});
			const pid = child.pid;
			let output = '';
			let omitted = 0;
			let timedOut = false;
			let cancelled = false;
			let settled = false;
			const timers: NodeJS.Timeout[] = [];

			const killGroup = (signal: NodeJS.Signals): void => {
				if (pid === undefined) {
					return;
				}
				try {
					process.kill(-pid, signal);
				} catch {
					// the group is already gone
				}
			};
			const stop = (): void => {
				killGroup('SIGTERM');
				timers.push(setTimeout(() => killGroup('SIGKILL'), KILL_GRACE_MS));
			};
			const finish = (exitCode: number | null): void => {
				if (settled) {
					return;
				}
				settled = true;
				timers.forEach(clearTimeout);
				options.signal.removeEventListener('abort', onAbort);
				// Whatever the command left running is stopped: commands are not allowed to outlive their call.
				killGroup('SIGKILL');
				child.stdout?.destroy();
				child.stderr?.destroy();
				for (const decoder of decoders) {
					append(decoder.end());
				}
				resolve({ exitCode, output, omitted, timedOut, cancelled });
			};
			const append = (text: string): void => {
				if (text === '') {
					return;
				}
				output += text;
				if (output.length > OUTPUT_TAIL_CHARS) {
					omitted += output.length - OUTPUT_TAIL_CHARS;
					output = output.slice(output.length - OUTPUT_TAIL_CHARS);
				}
			};
			const onAbort = (): void => {
				cancelled = true;
				stop();
			};

			const decoders = [new StringDecoder('utf8'), new StringDecoder('utf8')];
			child.stdout?.on('data', (chunk: Buffer) => append(decoders[0].write(chunk)));
			child.stderr?.on('data', (chunk: Buffer) => append(decoders[1].write(chunk)));
			child.on('error', (error: NodeJS.ErrnoException) => {
				if (settled) {
					return;
				}
				settled = true;
				timers.forEach(clearTimeout);
				options.signal.removeEventListener('abort', onAbort);
				reject(new TerminalError(`Could not start the command (${error.code ?? 'error'}).`));
			});
			// 'close' comes when the output pipes end; if something the shell started holds them open, give up on them.
			child.on('exit', () => timers.push(setTimeout(() => finish(exitOf(child.exitCode, child.signalCode)), CLOSE_WAIT_MS)));
			child.on('close', (code, signal) => finish(exitOf(code, signal)));

			timers.push(
				setTimeout(() => {
					timedOut = true;
					stop();
				}, options.timeoutMs)
			);
			options.signal.addEventListener('abort', onAbort, { once: true });
		});
	}
}

function exitOf(code: number | null, signal: NodeJS.Signals | null): number | null {
	return signal ? null : code;
}
