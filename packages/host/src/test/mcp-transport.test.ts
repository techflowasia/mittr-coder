import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { McpClient, McpError } from '@mittr/core';
import { serverEnvironment } from '../environment';
import { StdioMcpTransport } from '../node/node-mcp-transport';

const SERVER = `
const readline = require('readline');
const { spawn } = require('child_process');
const mode = process.argv[2] || '';
process.stderr.write('STDERR-SECRET-TEXT\\n');
if (mode === 'stubborn' || mode === 'deaf') { setInterval(() => {}, 1000); }
if (mode === 'stubborn') { process.on('SIGTERM', () => {}); }
const tools = ['echo','env','argv','crash','hang','noise','spawn'].map((name) => ({ name, description: name, inputSchema: { type: 'object' } }));
const send = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const m = JSON.parse(line);
  if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'script' } } });
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools } });
  if (m.method !== 'tools/call') return;
  const { name, arguments: a } = m.params;
  const reply = (t) => send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: t }] } });
  if (name === 'echo') return reply(JSON.stringify(a));
  if (name === 'env') return reply(JSON.stringify(Object.fromEntries(a.names.map((n) => [n, process.env[n] ?? null]))));
  if (name === 'argv') return reply(JSON.stringify(process.argv.slice(3)));
  if (name === 'crash') return process.exit(1);
  if (name === 'noise') { for (let i = 0; i < 25; i++) process.stdout.write('not json at all\\n'); return; }
  if (name === 'spawn') { const c = spawn('sleep', ['300'], { stdio: 'ignore' }); require('fs').writeFileSync(a.pidFile, String(c.pid)); return reply('started'); }
});
if (mode !== 'stubborn' && mode !== 'deaf') { rl.on('close', () => process.exit(0)); }
`;

const isAlive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};

(process.platform === 'win32' ? suite.skip : suite)('StdioMcpTransport with a real server process', function () {
	this.timeout(15_000);
	let dir: string;
	let script: string;
	setup(() => {
		dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-mcp-')));
		script = path.join(dir, 'server.js');
		fs.writeFileSync(script, SERVER);
	});
	teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

	const start = (extraArgs: string[] = [], env: Record<string, string> = serverEnvironment(process.env, [])) =>
		// The editor's own binary is Electron, not Node, so the script server is started with `node` from PATH.
		new McpClient(new StdioMcpTransport({ command: 'node', args: [script, ...extraArgs], cwd: dir, env }));
	const call = (client: McpClient, name: string, args: Record<string, unknown> = {}) => client.callTool(name, args, new AbortController().signal, 5_000);
	const textOf = (r: { content: unknown[] }) => (r.content[0] as { text: string }).text;

	test('the handshake, the tool list and a call work over the process\'s streams', async () => {
		const client = start();
		const connection = await client.connect();
		assert.deepStrictEqual(connection.tools.map((t) => t.name), ['echo', 'env', 'argv', 'crash', 'hang', 'noise', 'spawn']);
		assert.strictEqual(textOf(await call(client, 'echo', { a: 1 })), '{"a":1}');
		await client.close();
	});

	test('the server sees only the allow-listed variables and the ones its entry names', async () => {
		const source = { PATH: process.env.PATH, HOME: '/home/u', GITHUB_TOKEN: 'ghp_x', AWS_SECRET: 'aws_x', DOCS_TOKEN: 'docs_x' };
		const client = start([], serverEnvironment(source, ['DOCS_TOKEN']));
		await client.connect();
		const seen = JSON.parse(textOf(await call(client, 'env', { names: ['HOME', 'GITHUB_TOKEN', 'AWS_SECRET', 'DOCS_TOKEN'] })));
		assert.deepStrictEqual(seen, { HOME: '/home/u', GITHUB_TOKEN: null, AWS_SECRET: null, DOCS_TOKEN: 'docs_x' });
		await client.close();
	});

	test('no shell: arguments with shell characters reach the program as plain text and nothing is run', async () => {
		const marker = path.join(dir, 'SHOULD-NOT-EXIST');
		const hostile = [`; touch ${marker}`, `$(touch ${marker})`, '`touch x`', '| cat', '> out'];
		const client = start(['plain', ...hostile]);
		await client.connect();
		assert.deepStrictEqual(JSON.parse(textOf(await call(client, 'argv'))), hostile);
		assert.strictEqual(fs.existsSync(marker), false);
		await client.close();
	});

	test('a command that does not exist fails the connection with plain words', async () => {
		const client = new McpClient(new StdioMcpTransport({ command: path.join(dir, 'no-such-program'), args: [], cwd: dir, env: {} }));
		await assert.rejects(client.connect(), (e: unknown) => e instanceof McpError && e.message === 'The server command was not found.');
	});

	test('a server that exits during a call fails the call and the connection is closed', async () => {
		const client = start();
		await client.connect();
		const reasons: string[] = [];
		client.onClose((r) => reasons.push(r));
		await assert.rejects(call(client, 'crash'), (e: unknown) => e instanceof McpError && e.kind === 'closed');
		assert.strictEqual(client.isOpen, false);
		assert.deepStrictEqual(reasons, ['The server stopped.']);
	});

	test('a server that writes text that is not MCP is stopped, and nothing it wrote to its error output reaches anyone', async () => {
		const client = start();
		await client.connect();
		const reasons: string[] = [];
		client.onClose((r) => reasons.push(r));
		await assert.rejects(call(client, 'noise'), (e: unknown) => e instanceof McpError && e.kind === 'closed');
		assert.match(reasons[0], /not MCP/);
		assert.ok(!reasons.join(' ').includes('STDERR-SECRET'));
	});

	test('closing ends the server by closing its input first, quickly, when it honors that', async () => {
		const client = start();
		await client.connect();
		const began = Date.now();
		await client.close();
		assert.ok(Date.now() - began < 1500, 'a well-behaved server is not kept waiting');
	});

	test('closing stops everything the server started, so nothing outlives the tab', async () => {
		const client = start();
		await client.connect();
		const pidFile = path.join(dir, 'child.pid');
		await call(client, 'spawn', { pidFile });
		const pid = Number(fs.readFileSync(pidFile, 'utf8'));
		assert.ok(isAlive(pid), 'the program the server started is running');
		await client.close();
		await new Promise((r) => setTimeout(r, 200));
		assert.strictEqual(isAlive(pid), false, 'it was stopped with the server');
	});

	test('a server that ignores the closed input is asked to end, and one that ignores that too is killed', async function () {
		this.timeout(20_000);
		const asked = start(['stubborn']);
		await asked.connect();
		let began = Date.now();
		await asked.close();
		assert.ok(Date.now() - began >= 3800 && Date.now() - began < 9000, 'it was given time at each step and then killed');

		const deaf = start(['deaf']);
		await deaf.connect();
		began = Date.now();
		await deaf.close();
		assert.ok(Date.now() - began >= 1800 && Date.now() - began < 5000, 'it ended when it was asked, after the grace time');
	});

	test('closing twice is safe', async () => {
		const client = start();
		await client.connect();
		await client.close();
		await client.close();
	});
});

suite('serverEnvironment', () => {
	test('is built from the allow-list plus only the named variables that exist', () => {
		const env = serverEnvironment({ PATH: '/bin', HOME: '/h', LANG: 'C', GITHUB_TOKEN: 'x', MORE: 'y' }, ['MORE', 'MISSING']);
		assert.strictEqual(env.PATH, '/bin');
		assert.strictEqual(env.MORE, 'y');
		assert.ok(!('GITHUB_TOKEN' in env) && !('MISSING' in env));
		assert.strictEqual(env.TERM, 'dumb');
	});
});
