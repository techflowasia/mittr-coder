import { execFileSync, spawn } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import type { AddressInfo } from 'net';
import * as os from 'os';
import * as path from 'path';

export type Reply = { text: string[] } | { tool: { name: string; args: unknown } } | { status: number } | { hang: true };
export interface SeenRequest {
	headers: http.IncomingHttpHeaders;
	body: { model?: string; messages?: Array<{ role: string; content?: unknown }>; tools?: Array<{ function: { name: string } }> };
}

/** A fake OpenAI-compatible server: `scenario` decides each answer from the request and how many came before. */
export async function startServer(scenario: (request: SeenRequest, count: number) => Reply) {
	const seen: SeenRequest[] = [];
	const server = http.createServer((req, res) => {
		let raw = '';
		req.on('data', (d) => (raw += d));
		req.on('end', () => {
			const request: SeenRequest = { headers: req.headers, body: JSON.parse(raw || '{}') };
			seen.push(request);
			const reply = scenario(request, seen.length - 1);
			if ('hang' in reply) {
				return; // never answers; the connection ends when the client gives up
			}
			if ('status' in reply) {
				res.writeHead(reply.status, { 'content-type': 'application/json' });
				res.end(JSON.stringify({ error: { message: 'the fake provider failed' } }));
				return;
			}
			res.writeHead(200, { 'content-type': 'text/event-stream' });
			const send = (o: unknown) => res.write(`data: ${JSON.stringify(o)}\n\n`);
			if ('text' in reply) {
				for (const piece of reply.text) {
					send({ choices: [{ index: 0, delta: { content: piece } }] });
				}
				send({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] });
			} else {
				send({ choices: [{ index: 0, delta: { tool_calls: [{ index: 0, id: `call_${seen.length}`, type: 'function', function: { name: reply.tool.name, arguments: JSON.stringify(reply.tool.args) } }] } }] });
				send({ choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }] });
			}
			res.write('data: [DONE]\n\n');
			res.end();
		});
	});
	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
	const port = (server.address() as AddressInfo).port;
	return { port, seen, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

export interface Workspace {
	root: string;
	work: string;
	config: string;
	state: string;
	home: string;
	writeConfig(data: Record<string, unknown>, mode?: number): string;
	env(extra?: Record<string, string>): Record<string, string>;
	cleanup(): void;
}

/** The processes `startCli` left running, per workspace, so that `cleanup` can end them. */
const liveChildren = new WeakMap<object, Set<import('child_process').ChildProcess>>();

/** True when the process with this pid has `root` in its command line, so a pid the system has reused for something else is left alone. */
function runsFrom(pid: number, root: string): boolean {
	try {
		return execFileSync('ps', ['-p', String(pid), '-o', 'args='], { encoding: 'utf8' }).includes(root);
	} catch {
		return false;
	}
}

/** Ends what a test may have left behind: the commands still running and the MCP servers they started (each writes its pid to a `*.pid` file in the root). */
function killLeftovers(ws: Workspace): void {
	for (const child of liveChildren.get(ws) ?? []) {
		if (child.exitCode === null && child.signalCode === null) {
			child.kill('SIGKILL');
		}
	}
	liveChildren.delete(ws);
	let names: string[] = [];
	try {
		names = fs.readdirSync(ws.root).filter((name) => name.endsWith('.pid'));
	} catch {
		return;
	}
	for (const name of names) {
		const pid = Number(fs.readFileSync(path.join(ws.root, name), 'utf8'));
		if (Number.isInteger(pid) && pid > 0 && runsFrom(pid, ws.root)) {
			try {
				process.kill(pid, 'SIGKILL');
			} catch {
				// already gone
			}
		}
	}
}

/** A temporary home, config directory, state directory and project folder. */
export function workspace(port: number): Workspace {
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-e2e-')));
	const work = path.join(root, 'work');
	const config = path.join(root, 'cfg');
	const state = path.join(root, 'state');
	const home = path.join(root, 'home');
	for (const dir of [work, home]) {
		fs.mkdirSync(dir);
	}
	fs.mkdirSync(path.join(work, 'src'));
	fs.writeFileSync(path.join(work, 'src', 'a.ts'), 'export const a = 1;\n');
	const ws: Workspace = {
		root,
		work,
		config,
		state,
		home,
		writeConfig(data, mode = 0o600) {
			fs.mkdirSync(path.join(config, 'mittr'), { recursive: true, mode: 0o700 });
			const file = path.join(config, 'mittr', 'config.json');
			fs.writeFileSync(file, JSON.stringify({ provider: 'openai-compatible', model: 'fake-model', openaiCompatible: { baseUrl: `http://127.0.0.1:${port}/v1` }, ...data }));
			fs.chmodSync(file, mode);
			return file;
		},
		env(extra = {}) {
			return { PATH: process.env.PATH ?? '', HOME: home, XDG_CONFIG_HOME: config, XDG_STATE_HOME: state, ...extra };
		},
		cleanup() {
			killLeftovers(ws);
			fs.rmSync(root, { recursive: true, force: true });
		},
	};
	return ws;
}

export interface Run {
	code: number | null;
	stdout: string;
	stderr: string;
}

// MITTR_BIN runs the same tests against another build of the command, such as the packed single file.
const BIN = process.env.MITTR_BIN ? path.resolve(process.env.MITTR_BIN) : path.resolve(__dirname, '..', 'bin.js');

/** Runs the built `mittr` with the given arguments and standard input, and waits for it to end. */
export function runCli(ws: Workspace, args: string[], options: { stdin?: string; env?: Record<string, string>; cwd?: string; timeoutMs?: number } = {}): Promise<Run> {
	return new Promise((resolve, reject) => {
		const child = spawn(process.execPath, [BIN, ...args], { cwd: options.cwd ?? ws.work, env: ws.env(options.env), stdio: ['pipe', 'pipe', 'pipe'] });
		let stdout = '';
		let stderr = '';
		child.stdout.on('data', (d) => (stdout += d));
		child.stderr.on('data', (d) => (stderr += d));
		const timer = setTimeout(() => {
			child.kill('SIGKILL');
			reject(new Error(`mittr did not end in time.\nstdout: ${stdout}\nstderr: ${stderr}`));
		}, options.timeoutMs ?? 20_000);
		child.on('close', (code) => {
			clearTimeout(timer);
			resolve({ code, stdout, stderr });
		});
		child.stdin.on('error', () => undefined);
		child.stdin.end(options.stdin ?? '');
	});
}

export interface McpFixtureTool {
	name: string;
	description: string;
	inputSchema: { type: 'object' };
}

/**
 * The text of a tiny MCP server (stdio, newline-delimited JSON) for tests. It writes its pid to `pidFile`, answers the
 * handshake and `tools/list`, and can never outlive a test run: it exits when its input closes (which the system does
 * when the process that started it dies, even by SIGKILL) and, whatever happens, after `lifetimeMs`.
 */
export function mcpServerScript(pidFile: string, options: { tools?: McpFixtureTool[]; lifetimeMs?: number } = {}): string {
	const tools = options.tools ?? [];
	return `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
const rl = require('readline').createInterface({ input: process.stdin });
const send = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
rl.on('line', (line) => {
  const m = JSON.parse(line);
  if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'x' } } });
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools: ${JSON.stringify(tools)} } });
});
rl.on('close', () => process.exit(0));
setTimeout(() => process.exit(0), ${options.lifetimeMs ?? 120_000});
`;
}

export const lastUserText = (request: SeenRequest): string => {
	const users = (request.body.messages ?? []).filter((m) => m.role === 'user');
	const content = users[users.length - 1]?.content;
	return typeof content === 'string' ? content : JSON.stringify(content);
};

export const hasToolResult = (request: SeenRequest): boolean => (request.body.messages ?? []).some((m) => m.role === 'tool');

export interface LiveCli {
	child: import('child_process').ChildProcessWithoutNullStreams;
	stdout(): string;
	stderr(): string;
	/** Waits until `predicate` holds for what has been printed so far. */
	waitFor(predicate: (stdout: string, stderr: string) => boolean, what: string, ms?: number): Promise<void>;
	exited: Promise<number | null>;
}

/** Starts `mittr` and leaves it running, so a test can type to it and send it signals. */
export function startCli(ws: Workspace, args: string[], env: Record<string, string> = {}): LiveCli {
	const child = spawn(process.execPath, [BIN, ...args], { cwd: ws.work, env: ws.env(env), stdio: ['pipe', 'pipe', 'pipe'] });
	const live = liveChildren.get(ws) ?? new Set();
	live.add(child);
	liveChildren.set(ws, live);
	let stdout = '';
	let stderr = '';
	child.stdout.on('data', (d) => (stdout += d));
	child.stderr.on('data', (d) => (stderr += d));
	child.stdin.on('error', () => undefined);
	const exited = new Promise<number | null>((resolve) => child.on('close', (code) => resolve(code)));
	return {
		child,
		stdout: () => stdout,
		stderr: () => stderr,
		exited,
		async waitFor(predicate, what, ms = 10_000) {
			const end = Date.now() + ms;
			while (!predicate(stdout, stderr)) {
				if (Date.now() > end) {
					child.kill('SIGKILL');
					throw new Error(`timed out waiting for ${what}.\nstdout: ${stdout}\nstderr: ${stderr}`);
				}
				await new Promise((r) => setTimeout(r, 20));
			}
		},
	};
}
