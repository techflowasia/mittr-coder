import { spawn, type ChildProcess } from 'child_process';
import { StringDecoder } from 'string_decoder';
import { MCP_MAX_LINE, type McpTransport } from '@mittr/core';
import { commandEnvironment } from './node-terminal';

/** After closing a server's input, how long it has to end before it is asked to; and then before it is killed. */
const GRACE_MS = 2_000;

/** The environment a server gets: the same allow-list commands get, plus only the variables its entry names. */
export function serverEnvironment(source: NodeJS.ProcessEnv, inheritEnv: readonly string[]): Record<string, string> {
	const env = commandEnvironment(source);
	for (const name of inheritEnv) {
		const value = source[name];
		if (value !== undefined) {
			env[name] = value;
		}
	}
	return env;
}

export interface StdioOptions {
	command: string;
	args: readonly string[];
	cwd: string;
	env: Record<string, string>;
}

/**
 * Talks to an MCP server started as a local process: one message per line over its standard streams. The
 * command is run directly, never through a shell, in its own process group so that everything it started can
 * be stopped. Its error output is discarded: it can hold secrets and is not the assistant's or the user's to read.
 */
export class StdioMcpTransport implements McpTransport {
	private child: ChildProcess | undefined;
	private closing: Promise<void> | undefined;
	private ended = false;

	constructor(private readonly options: StdioOptions) {}

	open(handlers: { onLine(line: string): void; onClose(reason: string): void }): void {
		const finish = (reason: string): void => {
			if (!this.ended) {
				this.ended = true;
				handlers.onClose(reason);
			}
		};
		let child: ChildProcess;
		try {
			child = spawn(this.options.command, [...this.options.args], {
				cwd: this.options.cwd,
				env: this.options.env,
				stdio: ['pipe', 'pipe', 'ignore'],
				detached: true,
				shell: false,
			});
		} catch {
			finish('The server could not be started.');
			return;
		}
		this.child = child;
		const decoder = new StringDecoder('utf8');
		let buffer = '';
		child.stdout?.on('data', (chunk: Buffer) => {
			buffer += decoder.write(chunk);
			let index = buffer.indexOf('\n');
			while (index !== -1) {
				const line = buffer.slice(0, index).replace(/\r$/, '');
				buffer = buffer.slice(index + 1);
				handlers.onLine(line);
				index = buffer.indexOf('\n');
			}
			// A line that never ends is handed over as it is, so the client can refuse it and stop the server.
			if (buffer.length > MCP_MAX_LINE) {
				handlers.onLine(buffer.slice(0, MCP_MAX_LINE + 1));
				buffer = '';
			}
		});
		child.stdin?.on('error', () => undefined);
		child.on('error', (error: NodeJS.ErrnoException) => finish(error.code === 'ENOENT' ? 'The server command was not found.' : 'The server could not be started.'));
		child.on('exit', () => finish('The server stopped.'));
	}

	send(line: string): void {
		const stdin = this.child?.stdin;
		if (stdin && stdin.writable) {
			stdin.write(`${line}\n`);
		}
	}

	close(): Promise<void> {
		this.closing ??= this.shutdown();
		return this.closing;
	}

	private async shutdown(): Promise<void> {
		const child = this.child;
		if (!child || child.pid === undefined) {
			return;
		}
		const pid = child.pid;
		const exited = new Promise<void>((resolve) => {
			if (child.exitCode !== null || child.signalCode !== null) {
				resolve();
			} else {
				child.once('exit', () => resolve());
			}
		});
		const within = (ms: number) => Promise.race([exited.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
		const killGroup = (signal: NodeJS.Signals): void => {
			try {
				process.kill(-pid, signal);
			} catch {
				// the group is already gone
			}
		};
		// Closing the input is the signal servers are told to honor; then the process is asked, then killed.
		child.stdin?.end();
		if (!(await within(GRACE_MS))) {
			killGroup('SIGTERM');
			if (!(await within(GRACE_MS))) {
				killGroup('SIGKILL');
				await within(GRACE_MS);
			}
		}
		// Whatever the server started and left running is stopped too.
		killGroup('SIGKILL');
		child.stdout?.destroy();
	}
}
