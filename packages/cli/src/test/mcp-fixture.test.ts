import * as assert from 'assert';
import { spawn, type ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { mcpServerScript } from './e2e-rig';

const alive = (pid: number): boolean => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};
const until = async (what: string, ok: () => boolean, ms = 5000): Promise<void> => {
	const end = Date.now() + ms;
	while (!ok()) {
		if (Date.now() > end) {
			throw new Error(`timed out waiting for ${what}`);
		}
		await new Promise((r) => setTimeout(r, 20));
	}
};

suite('The MCP server used by the end-to-end tests cannot outlive them', () => {
	let dir: string;
	const children: ChildProcess[] = [];
	setup(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-mcpfix-'));
	});
	teardown(() => {
		for (const child of children.splice(0)) {
			child.kill('SIGKILL');
		}
		fs.rmSync(dir, { recursive: true, force: true });
	});
	const script = (options?: Parameters<typeof mcpServerScript>[1]) => {
		const file = path.join(dir, 'mcp.js');
		fs.writeFileSync(file, mcpServerScript(path.join(dir, 'mcp.pid'), options));
		return file;
	};
	const start = (file: string) => {
		const child = spawn(process.execPath, [file], { stdio: ['pipe', 'pipe', 'ignore'] });
		children.push(child);
		return child;
	};
	const pidOf = async () => {
		await until('the pid file', () => fs.existsSync(path.join(dir, 'mcp.pid')) && fs.readFileSync(path.join(dir, 'mcp.pid'), 'utf8') !== '');
		return Number(fs.readFileSync(path.join(dir, 'mcp.pid'), 'utf8'));
	};

	test('it still answers the handshake and lists the tools it was given', async () => {
		const tools = [{ name: 'ping', description: 'p', inputSchema: { type: 'object' as const } }];
		const child = start(script({ tools }));
		const lines: string[] = [];
		child.stdout!.on('data', (d) => lines.push(...String(d).split('\n').filter(Boolean)));
		child.stdin!.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })}\n`);
		child.stdin!.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })}\n`);
		await until('both answers', () => lines.length >= 2);
		assert.strictEqual(JSON.parse(lines[0]).result.serverInfo.name, 'x');
		assert.deepStrictEqual(JSON.parse(lines[1]).result.tools, tools);
		child.stdin!.end();
	});

	test('it exits when its input closes', async () => {
		const child = start(script());
		const pid = await pidOf();
		assert.ok(alive(pid));
		child.stdin!.end();
		await until('the server to exit', () => !alive(pid));
	});

	test('it exits on its own after its lifetime even when its input stays open', async () => {
		const child = start(script({ lifetimeMs: 300 }));
		const pid = await pidOf();
		await until('the server to exit by itself', () => !alive(pid), 3000);
		assert.ok(child.stdin !== null);
	});

	test('it is gone when the process that started it is killed outright, which is how it used to be left behind', async () => {
		const file = script();
		const parent = spawn(
			process.execPath,
			['-e', `const { spawn } = require('child_process'); spawn(process.execPath, [${JSON.stringify(file)}], { stdio: ['pipe', 'pipe', 'ignore'] }); setInterval(() => {}, 1000);`],
			{ stdio: 'ignore' }
		);
		children.push(parent);
		const pid = await pidOf();
		assert.ok(alive(pid));
		parent.kill('SIGKILL');
		await until('the server to exit after its parent was killed', () => !alive(pid));
	});
});
