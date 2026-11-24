import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { FakeProvider, type FakeStep } from '@mittr/core/testing';
import type { PendingRequest } from '@mittr/protocol';
import { describeSetupIssue } from '../node/env-secrets';
import { createNodeController, type NodeController } from '../node/node-controller';
import { historyDir } from '../node/paths';
import type { ResolvedProvider } from '../provider-factory';
import { FakePanel } from './fakes';

let root: string;
let work: string;
let state: string;
const opened: NodeController[] = [];

setup(() => {
	root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-nodectl-')));
	work = path.join(root, 'work');
	state = path.join(root, 'state');
	fs.mkdirSync(path.join(work, 'src'), { recursive: true });
	fs.writeFileSync(path.join(work, 'src', 'a.ts'), 'export const a = 1;\n');
});
teardown(async () => {
	await Promise.all(opened.splice(0).map((c) => c.close()));
	fs.rmSync(root, { recursive: true, force: true });
});

function build(replies: FakeStep[][], options: { trusted: boolean; config?: Record<string, unknown>; say?: (l: string) => void; realProvider?: boolean } = { trusted: true }) {
	const panel = new FakePanel();
	const provider = Object.assign(new FakeProvider(replies), { endpoint: 'gateway.example.com' });
	const said: string[] = [];
	const node = createNodeController({
		panel,
		env: { PATH: process.env.PATH, XDG_STATE_HOME: state },
		cwd: work,
		configFile: path.join(root, 'config.json'),
		config: { provider: 'openai-compatible', model: 'm1', ...options.config },
		trusted: options.trusted,
		say: (line) => {
			said.push(line);
			options.say?.(line);
		},
		// With `realProvider` the host's own provider setup runs, so a missing key shows up as it would for a user.
		controllerOverrides: options.realProvider ? {} : { resolveProvider: async (): Promise<ResolvedProvider> => ({ ok: true, provider, apiKey: undefined }) },
	});
	opened.push(node);
	return { ...node, panel, provider, said };
}

const edit: FakeStep = { toolCall: { name: 'edit_file', input: { path: 'src/a.ts', search: 'a = 1', replace: 'a = 2' } } };
const aTs = () => fs.readFileSync(path.join(work, 'src', 'a.ts'), 'utf8');
const pending = (panel: FakePanel) => panel.last()?.pending as Extract<PendingRequest, { kind: 'approval' }> | undefined;
const toolNames = (provider: FakeProvider, request = 0) => (provider.requests[request].tools ?? []).map((t) => t.name);
const until = async <T>(read: () => T | undefined | false, what: string, ms = 2000): Promise<T> => {
	const end = Date.now() + ms;
	for (;;) {
		const value = read();
		if (value) {
			return value;
		}
		if (Date.now() > end) {
			throw new Error(`timed out waiting for ${what}`);
		}
		await new Promise((r) => setTimeout(r, 10));
	}
};

suite('createNodeController', () => {
	test('defaults to anthropic without configured provider for CLI and server', async () => {
		const panel = new FakePanel();
		const node = createNodeController({ panel, env: {}, cwd: work, configFile: path.join(root, 'config.json'), config: {}, trusted: false, say: () => undefined });
		opened.push(node);
		await node.controller.handle({ type: 'ready' });
		assert.strictEqual(panel.last().provider, 'anthropic');
	});

	test('the tools are the read tools, the edit tools and the command tool, with no diagnostics, and the prompt does not mention diagnostics', async () => {
		const n = build([[{ text: 'hi' }]]);
		await n.controller.handle({ type: 'send', text: 'hello' });
		const names = toolNames(n.provider);
		for (const name of ['read_file', 'list_files', 'search_files', 'ask_user', 'delegate', 'edit_file', 'write_file', 'run_command']) {
			assert.ok(names.includes(name), name);
		}
		assert.ok(!names.includes('get_diagnostics'));
		assert.doesNotMatch(n.provider.requests[0].system ?? '', /diagnostic/i);
	});

	test('a saved conversation goes to the owner-only history directory of the folder, only when the folder is trusted and saving is on', async () => {
		const trusted = build([[{ text: 'hi' }]], { trusted: true });
		await trusted.controller.handle({ type: 'send', text: 'hello' });
		await trusted.close();
		const dir = historyDir({ XDG_STATE_HOME: state }, work);
		assert.ok(fs.readdirSync(dir).some((f) => f.endsWith('.json')));
		assert.strictEqual(fs.statSync(dir).mode & 0o777, 0o700);
		fs.rmSync(state, { recursive: true, force: true });

		const untrusted = build([[{ text: 'hi' }]], { trusted: false });
		await untrusted.controller.handle({ type: 'send', text: 'hello' });
		await untrusted.close();
		assert.strictEqual(fs.existsSync(state), false, 'an untrusted folder saves nothing');

		const off = build([[{ text: 'hi' }]], { trusted: true, config: { history: { enabled: false } } });
		await off.controller.handle({ type: 'send', text: 'hello' });
		await off.close();
		assert.strictEqual(fs.existsSync(state), false, 'saving is off');
		assert.deepStrictEqual(fs.readdirSync(work), ['src'], 'nothing is added to the project');
	});

	test('the user\'s auto-approve settings apply in a trusted folder and not in an untrusted one', async () => {
		const config = { autoApprove: { editFile: true } };
		const trusted = build([[edit], [{ text: 'done' }]], { trusted: true, config });
		await trusted.controller.handle({ type: 'send', text: 'change it' });
		assert.strictEqual(aTs(), 'export const a = 2;\n');
		assert.strictEqual(pending(trusted.panel), undefined);

		fs.writeFileSync(path.join(work, 'src', 'a.ts'), 'export const a = 1;\n');
		const untrusted = build([[edit], [{ text: 'done' }]], { trusted: false, config });
		const running = untrusted.controller.handle({ type: 'send', text: 'change it' });
		const ask = await until(() => pending(untrusted.panel), 'the request');
		assert.strictEqual(aTs(), 'export const a = 1;\n', 'nothing was changed before the answer');
		await untrusted.controller.handle({ type: 'approval_response', id: ask.id, decision: 'reject' });
		await running;
		assert.strictEqual(aTs(), 'export const a = 1;\n');
	});

	test('MCP servers start only in a trusted folder, and are stopped by close', async function () {
		this.timeout(15_000);
		const pidFile = path.join(root, 'mcp.pid');
		const script = path.join(root, 'mcp.js');
		fs.writeFileSync(
			script,
			`require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
const rl = require('readline').createInterface({ input: process.stdin });
const send = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
rl.on('line', (line) => {
  const m = JSON.parse(line);
  if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'x' } } });
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools: [{ name: 'ping', description: 'p', inputSchema: { type: 'object' } }] } });
});
rl.on('close', () => process.exit(0));
`
		);
		const config = { mcp: { servers: { demo: { command: 'node', args: [script] } } } };
		const untrusted = build([[{ text: 'hi' }]], { trusted: false, config });
		await untrusted.controller.handle({ type: 'send', text: 'hello' });
		assert.ok(!toolNames(untrusted.provider).some((n) => n.startsWith('mcp__')));
		assert.strictEqual(fs.existsSync(pidFile), false, 'no server was started');

		const trusted = build([[{ text: 'hi' }]], { trusted: true, config });
		await trusted.controller.handle({ type: 'send', text: 'hello' });
		assert.ok(toolNames(trusted.provider).includes('mcp__demo__ping'));
		const pid = Number(fs.readFileSync(pidFile, 'utf8'));
		await trusted.close();
		await new Promise((r) => setTimeout(r, 300));
		assert.throws(() => process.kill(pid, 0), 'the server was stopped by close');
	});

	test('a missing key is reported in the host\'s words, and the setup actions use the say callback', async () => {
		const n = build([[{ text: 'x' }]], { trusted: true, realProvider: true, config: { provider: 'anthropic', model: 'claude-x' } });
		const asking = n.controller.handle({ type: 'send', text: 'hello' });
		await asking;
		assert.deepStrictEqual(n.panel.last().setupIssue, { kind: 'missing_key', provider: 'anthropic' });
		await n.controller.handle({ type: 'fix_setup', action: 'set_key', provider: 'anthropic' });
		assert.deepStrictEqual(n.said, ['Set ANTHROPIC_API_KEY in your environment, then start mittr again. Keys are never stored.']);
	});

	test('close can be called twice, saves once, and says nothing when all is well', async () => {
		const n = build([[{ text: 'hi' }]]);
		await n.controller.handle({ type: 'send', text: 'hello' });
		await Promise.all([n.close(), n.close()]);
		await n.close();
		const dir = historyDir({ XDG_STATE_HOME: state }, work);
		assert.strictEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').length, 1);
		assert.deepStrictEqual(n.said, []);
	});
	test('the @ picker finds the folder\'s real files, and a chosen file goes with the next message as reference material', async () => {
		fs.writeFileSync(path.join(work, '.gitignore'), 'ignored.txt\n');
		fs.writeFileSync(path.join(work, 'ignored.txt'), 'IGNORED-TEXT');
		fs.writeFileSync(path.join(work, '.env'), 'API_TOKEN=SECRET-VALUE');
		const { controller, panel, provider } = build([[{ text: 'Seen.' }]]);
		await controller.handle({ type: 'mention_search', id: 1, query: 'a.ts' });
		const results = panel.messages.filter((m) => m.type === 'mention_results').pop() as { paths: string[]; incomplete: boolean };
		assert.deepStrictEqual(results.paths, ['src/a.ts']);
		assert.strictEqual(results.incomplete, false);
		await controller.handle({ type: 'mention_search', id: 2, query: '' });
		const everything = (panel.messages.filter((m) => m.type === 'mention_results').pop() as { paths: string[] }).paths;
		assert.ok(!everything.includes('ignored.txt') && !everything.includes('.env'));
		await controller.handle({ type: 'mention_add', path: 'src/a.ts' });
		assert.deepStrictEqual(panel.last().mentions, ['src/a.ts']);
		await controller.handle({ type: 'send', text: 'look at it' });
		assert.match(JSON.stringify(provider.requests[0].messages), /export const a = 1;/);
		assert.ok(!JSON.stringify(provider.requests[0].messages).includes('SECRET-VALUE'));
	});
	test('a skill of the folder is found by the / search, and a chosen one goes with the next message only in a trusted folder', async () => {
		const dir = path.join(work, '.agents', 'skills', 'alpha');
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: alpha\ndescription: Say hello\n---\n\nALPHA-STEPS\n');
		const trusted = build([[{ text: 'Seen.' }]]);
		await trusted.controller.handle({ type: 'skill_search', id: 1, query: 'alp' });
		const found = trusted.panel.messages.filter((m) => m.type === 'skill_results').pop() as { skills: { name: string }[] };
		assert.deepStrictEqual(found.skills.map((s) => s.name), ['alpha']);
		await trusted.controller.handle({ type: 'skill_add', name: 'alpha' });
		await trusted.controller.handle({ type: 'send', text: 'greet' });
		assert.match(JSON.stringify(trusted.provider.requests[0].messages), /ALPHA-STEPS/);

		const untrusted = build([[{ text: 'Seen.' }]], { trusted: false });
		await untrusted.controller.handle({ type: 'skill_search', id: 1, query: '' });
		const none = untrusted.panel.messages.filter((m) => m.type === 'skill_results').pop() as { skills: unknown[] };
		assert.deepStrictEqual(none.skills, []);
		await untrusted.controller.handle({ type: 'skill_add', name: 'alpha' });
		await untrusted.controller.handle({ type: 'send', text: 'greet' });
		assert.ok(!JSON.stringify(untrusted.provider.requests[0].messages).includes('ALPHA-STEPS'));
	});
});

suite('describeSetupIssue', () => {
	test('each kind of missing setting is explained with what to do', () => {
		assert.strictEqual(describeSetupIssue({ kind: 'missing_key', provider: 'anthropic' }, {}, '/c.json'), 'No API key for anthropic. Set ANTHROPIC_API_KEY in your environment.');
		assert.strictEqual(describeSetupIssue({ kind: 'missing_key', provider: 'openai-compatible' }, { openaiCompatible: { apiKeyEnv: 'MY_KEY' } }, '/c.json'), 'No API key for openai-compatible. Set MY_KEY in your environment.');
		assert.strictEqual(describeSetupIssue({ kind: 'missing_model' }, {}, '/c.json'), 'No model is set. Use --model NAME, or set "model" in /c.json.');
		assert.strictEqual(describeSetupIssue({ kind: 'missing_base_url', setting: 'mittrCoder.openaiCompatible.baseUrl' }, {}, '/c.json'), 'Set openaiCompatible.baseUrl in /c.json.');
	});

});
