import * as assert from 'assert';
import { FakeMcpTransport, standardServer } from '@mittr/core/testing';
import { MCP_MAX_TOOLS_TOTAL, type McpTransport } from '@mittr/core';
import { McpHost, type McpHostDeps } from '../mcp-host';
import type { McpConfig, McpServerConfig } from '../mcp-config';

const entry = (name: string, extra: Partial<McpServerConfig> = {}): McpServerConfig => ({ name, command: `/bin/${name}`, args: [], inheritEnv: [], ...extra });
const tool = (name: string) => ({ name, description: name, inputSchema: { type: 'object' } });

function rig(initial: McpConfig, options: { tools?: Record<string, unknown[]>; deps?: Partial<McpHostDeps> } = {}) {
	const state = { config: initial, trusted: true, folder: '/work/app' as string | undefined, now: 1_000_000 };
	const made: Array<{ server: McpServerConfig; cwd: string; env: Record<string, string>; transport: FakeMcpTransport }> = [];
	const host = new McpHost({
		config: () => state.config,
		trusted: () => state.trusted,
		workspaceFolder: () => state.folder,
		env: { PATH: '/usr/bin', HOME: '/home/u', GITHUB_TOKEN: 'ghp_x', AWS_SECRET: 'aws_x', DOCS_TOKEN: 'docs_x' },
		platformSupported: true,
		now: () => state.now,
		makeTransport: (server, cwd, env): McpTransport => {
			const transport = new FakeMcpTransport();
			transport.onMessage = standardServer({ pages: [options.tools?.[server.name] ?? [tool('echo')]] });
			made.push({ server, cwd, env, transport });
			return transport;
		},
		...options.deps,
	});
	return { host, state, made };
}

suite('McpHost', () => {
	test('a Code turn starts the listed servers and offers their tools with a notice that names them', async () => {
		const { host, made } = rig({ servers: [entry('docs')], invalid: [] }, { tools: { docs: [tool('search'), tool('read.page')] } });
		const prepared = await host.prepare();
		assert.deepStrictEqual(prepared.tools.map((t) => t.name), ['mcp__docs__search', 'mcp__docs__read_page']);
		assert.deepStrictEqual(prepared.notices, ['MCP server "docs" connected: 2 tools (mcp__docs__search, mcp__docs__read_page).']);
		assert.strictEqual(made.length, 1);
		assert.strictEqual(made[0].cwd, '/work/app');
	});

	test('a running server is reused and the connect notice is not repeated', async () => {
		const { host, made } = rig({ servers: [entry('docs')], invalid: [] });
		await host.prepare();
		const again = await host.prepare();
		assert.strictEqual(made.length, 1);
		assert.strictEqual(again.tools.length, 1);
		assert.deepStrictEqual(again.notices, []);
	});

	test('nothing is started in a workspace that is not trusted, without a folder, or where processes are not supported; running servers stop', async () => {
		const trusted = rig({ servers: [entry('docs')], invalid: [] });
		trusted.state.trusted = false;
		assert.deepStrictEqual(await trusted.host.prepare(), { tools: [], notices: [] });
		assert.strictEqual(trusted.made.length, 0);
		const noFolder = rig({ servers: [entry('docs')], invalid: [] });
		noFolder.state.folder = undefined;
		assert.deepStrictEqual((await noFolder.host.prepare()).tools, []);
		assert.strictEqual(noFolder.made.length, 0);
		const unsupported = rig({ servers: [entry('docs')], invalid: [] }, { deps: { platformSupported: false } });
		assert.deepStrictEqual((await unsupported.host.prepare()).tools, []);
		assert.strictEqual(unsupported.made.length, 0);
		const revoked = rig({ servers: [entry('docs')], invalid: [] });
		await revoked.host.prepare();
		revoked.state.trusted = false;
		assert.deepStrictEqual((await revoked.host.prepare()).tools, []);
		assert.ok(revoked.made[0].transport.closeCalls > 0, 'trust withdrawn stops the server');
	});

	test('the server gets only the allow-listed environment and the variables its entry names', async () => {
		const { host, made } = rig({ servers: [entry('docs', { inheritEnv: ['DOCS_TOKEN', 'NOT_SET'] })], invalid: [] });
		await host.prepare();
		const env = made[0].env;
		assert.strictEqual(env.PATH, '/usr/bin');
		assert.strictEqual(env.DOCS_TOKEN, 'docs_x');
		assert.ok(!('GITHUB_TOKEN' in env) && !('AWS_SECRET' in env) && !('NOT_SET' in env));
	});

	test('an entry that was removed stops, and one that changed is started again', async () => {
		const { host, state, made } = rig({ servers: [entry('docs'), entry('wiki')], invalid: [] });
		await host.prepare();
		state.config = { servers: [entry('docs', { args: ['--new'] })], invalid: [] };
		const prepared = await host.prepare();
		assert.deepStrictEqual(prepared.tools.map((t) => t.name), ['mcp__docs__echo']);
		assert.strictEqual(made.length, 3, 'docs started again');
		assert.ok(made[0].transport.closeCalls > 0, 'the old docs was stopped');
		assert.ok(made[1].transport.closeCalls > 0, 'wiki was stopped');
	});

	test('a server that exits is reported at the next turn and started again', async () => {
		const { host, made } = rig({ servers: [entry('docs')], invalid: [] });
		await host.prepare();
		made[0].transport.end('The server stopped.');
		const prepared = await host.prepare();
		assert.deepStrictEqual(prepared.notices[0], 'MCP server "docs" stopped: The server stopped.');
		assert.ok(prepared.notices[1].startsWith('MCP server "docs" connected'));
		assert.strictEqual(made.length, 2);
		assert.strictEqual(prepared.tools.length, 1);
	});

	test('a server that cannot be used is named once with the reason, left alone for a minute, then tried again', async () => {
		const { host, state, made } = rig({ servers: [entry('bad')], invalid: [] }, { tools: {} });
		const original = host['deps'].makeTransport!;
		host['deps'].makeTransport = (server, cwd, env) => {
			const transport = original(server, cwd, env) as FakeMcpTransport;
			transport.onMessage = (m, t) => m.method === 'initialize' && t.fail(m.id, -32602, 'Unsupported protocol version', { supported: ['2026-07-28'] });
			return transport;
		};
		const first = await host.prepare();
		assert.deepStrictEqual(first.notices, ['MCP server "bad" could not be used: The server needs a newer MCP revision than this client speaks.']);
		assert.deepStrictEqual((await host.prepare()).notices, []);
		assert.strictEqual(made.length, 1, 'not tried again at once');
		state.now += 61_000;
		const later = await host.prepare();
		assert.strictEqual(made.length, 2, 'tried again after a minute');
		assert.deepStrictEqual(later.notices, [], 'the same words are not said again');
		state.config = { servers: [entry('bad', { args: ['--x'] })], invalid: [] };
		await host.prepare();
		assert.strictEqual(made.length, 3, 'a changed entry is tried at once');
	});

	test('what was left out is named, and the number of tools in all is limited', async () => {
		const many = Array.from({ length: 35 }, (_, i) => tool(`t${i}`));
		const { host } = rig({ servers: [entry('a'), entry('b'), entry('c')], invalid: [] }, { tools: { a: many, b: many, c: many } });
		const prepared = await host.prepare();
		assert.strictEqual(prepared.tools.length, MCP_MAX_TOOLS_TOTAL);
		assert.ok(prepared.notices.some((n) => n.startsWith('MCP server "a": 5 tools were left out: ')));
		assert.ok(prepared.notices.some((n) => n.startsWith('MCP server "c": 35 tools were left out: ') || n.includes('"c"')));
	});

	test('an invalid entry is named once', async () => {
		const { host } = rig({ servers: [], invalid: [{ name: 'bad name', reason: 'a server name may have only letters' }] });
		assert.deepStrictEqual((await host.prepare()).notices, ['MCP server "bad name" is ignored: a server name may have only letters.']);
		assert.deepStrictEqual((await host.prepare()).notices, []);
	});

	test('dispose stops every server', async () => {
		const { host, made } = rig({ servers: [entry('a'), entry('b')], invalid: [] });
		await host.prepare();
		await host.dispose();
		assert.ok(made.every((m) => m.transport.closeCalls > 0));
		assert.deepStrictEqual((await host.prepare()).tools.length, 2, 'a later turn starts them again');
	});
});
