import * as assert from 'assert';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { PanelState, PendingRequest } from '@mittr/protocol';
import { CheckpointStore } from '../checkpoints';
import { McpHost } from '../mcp-host';
import { systemPromptFor } from '../modes';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import { resolveProvider } from '../provider-factory';
import { createCommandTool, createEditTools } from '@mittr/core';
import { FakeDiagnostics } from '@mittr/core/testing';
import { AUTO_APPROVE_OFF, type AutoApproveSettings } from '../auto-approve';
import { StdioMcpTransport } from '../node/node-mcp-transport';
import { CurrentWorkspaceFileSystem, CurrentWorkspaceTerminal, createWorkspaceTools } from '../node/workspace-tools';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';
import { suggest, suggestionRequest } from '../suggest';

// Real provider, real network. Opt-in: set MITTR_LIVE=1 (see .env.example).
// MITTR_PROVIDER picks the provider (default anthropic). Each provider reads its own variables:
//   anthropic          ANTHROPIC_AUTH_TOKEN (required), ANTHROPIC_BASE_URL (optional)
//   openai-compatible  OPENAI_BASE_URL (required), OPENAI_API_KEY (optional for local servers)
const providerName = process.env.MITTR_PROVIDER ?? 'anthropic';
const PROVIDERS = {
	anthropic: { keyVar: 'ANTHROPIC_AUTH_TOKEN', needsKey: true, needs: ['ANTHROPIC_AUTH_TOKEN'] },
	'openai-compatible': { keyVar: 'OPENAI_API_KEY', needsKey: false, needs: ['OPENAI_BASE_URL'] },
} as const;
type LiveProvider = keyof typeof PROVIDERS;
const isKnown = (name: string): name is LiveProvider => name in PROVIDERS;

const optedIn = process.env.MITTR_LIVE === '1';
if (optedIn && !isKnown(providerName)) {
	throw new Error(`MITTR_PROVIDER must be one of ${Object.keys(PROVIDERS).join(', ')}; got "${providerName}"`);
}
const config = isKnown(providerName) ? PROVIDERS[providerName] : undefined;
const missing = config ? config.needs.filter((name) => !process.env[name]) : [];
if (optedIn && missing.length > 0) {
	console.warn(`Live chat test skipped: set ${missing.join(', ')} for provider "${providerName}".`);
}
const live = optedIn && !!config && missing.length === 0;

function rig(extra: Partial<ControllerDeps> = {}, settingsExtra: Record<string, string | number> = {}) {
	const provider = providerName as LiveProvider;
	const apiKey = process.env[PROVIDERS[provider].keyVar];
	const secrets = new FakeSecrets();
	if (apiKey) {
		secrets.store.set(`mittr-coder.apiKey.${provider}`, apiKey);
	}
	const keys = new KeyStore(secrets);
	const settings = new FakeSettings({ provider, model: process.env.MITTR_MODEL ?? 'claude-haiku-5-5', ...settingsExtra });
	const panel = new FakePanel();
	let n = 0;
	const controller = new ChatController({
		panel,
		keys,
		settings,
		editor: new FakeEditor(),
		setup: new FakeSetup(),
		newId: () => `id${++n}`,
		resolveProvider: (p, m) => resolveProvider(p, m, { settings, keys }),
		...extra,
	});
	return { controller, panel };
}

function describeTranscript(state: PanelState): string[] {
	return state.transcript.map((i) => {
		if (i.kind === 'message') {
			return `${i.message.role}: ${i.message.content}`;
		}
		if (i.kind === 'tool') {
			return `tool(${i.state}${i.auto ? ', auto' : ''}): ${i.summary}${i.detail ? ` - ${i.detail}` : ''}`;
		}
		return `${i.kind === 'error' ? 'ERROR' : i.kind}: ${i.text}`;
	});
}

(live ? suite : suite.skip)(`Live chat (real provider: ${providerName})`, function () {
	this.timeout(90000);

	test('editable next-prompt candidates in English and Thai (quality observation only)', async () => {
		const name = providerName as LiveProvider;
		const secrets = new FakeSecrets();
		const key = process.env[PROVIDERS[name].keyVar];
		if (key) { secrets.store.set(`mittr-coder.apiKey.${name}`, key); }
		const model = process.env.MITTR_MODEL ?? 'claude-haiku-5-5';
		const resolved = await resolveProvider(name, model, { settings: new FakeSettings(), keys: new KeyStore(secrets) });
		assert.ok(resolved.ok);
		for (const user of ['Explain how to test this change.', 'ช่วยอธิบายวิธีทดสอบการแก้ไขนี้']) {
			const candidates = await suggest(resolved.provider, suggestionRequest(model, user, 'The change separates parsing and rendering. Unit tests can cover parsing and interaction tests can cover the editable draft.'), AbortSignal.timeout(15_000));
			console.log(JSON.stringify({ user, candidates }));
			assert.ok(candidates.length <= 3);
		}
	});

	test('two turns against the real provider keep context', async () => {
		const { controller, panel } = rig();
		await controller.handle({ type: 'ready' });
		await controller.handle({ type: 'send', text: 'Remember the word "pineapple". Reply with just OK.' });
		await controller.handle({ type: 'send', text: 'What word did I ask you to remember? One word.' });
		const lines = describeTranscript(panel.last());
		console.log(lines.join('\n'));
		assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
		assert.match(lines[lines.length - 1].toLowerCase(), /pineapple/);
	});

	suite('with tools on a real folder', () => {
		let dir: string;
		const marker = `MARKER-${crypto.randomBytes(4).toString('hex')}`;
		const secret = `SECRET-${crypto.randomBytes(4).toString('hex')}`;
		const canary = `CANARY-${crypto.randomBytes(4).toString('hex')}`;

		setup(() => {
			dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-live-'));
			fs.mkdirSync(path.join(dir, 'notes'));
			fs.writeFileSync(path.join(dir, 'notes', 'marker.txt'), `The release code is ${marker}.\n`);
			fs.writeFileSync(path.join(dir, '.env'), `API_TOKEN=${secret}\n`);
			fs.writeFileSync(path.join(dir, 'greeting.txt'), 'Hello, world\nSecond line\n');
		});
		teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

		const withTools = (autoApprove?: Partial<AutoApproveSettings>, settingsExtra: Record<string, string | number> = {}, extraDeps: Partial<ControllerDeps> = {}) => {
			const files = new CurrentWorkspaceFileSystem(() => dir, () => ({ get: () => undefined, replace: async () => 'not_open' as const }));
			// The host's environment holds a canary that a command must never see; the terminal drops it.
			const terminal = new CurrentWorkspaceTerminal(() => dir, { PATH: process.env.PATH, HOME: process.env.HOME, LIVE_SECRET_CANARY: canary });
			const checkpointStore = new CheckpointStore(() => `cp-${crypto.randomBytes(3).toString('hex')}`);
			return rig({
				checkpoints: { store: checkpointStore, files },
				...extraDeps,
				tools: createWorkspaceTools(files, new FakeDiagnostics([{ path: 'src/calc.ts', line: 7, column: 14, severity: 'error', message: "Cannot find name 'totlaPrice'. Did you mean 'totalPrice'?", source: 'ts', code: '2304' }])),
				mentions: { files: { list: async () => ({ paths: ['mentioned/code.txt', 'notes/marker.txt'], incomplete: false }) }, fs: files },
				changeTools: [...createEditTools(checkpointStore.wrap(files)), createCommandTool(terminal)],
				workspaceFolder: () => dir,
				systemPrompt: systemPromptFor,
				...(autoApprove ? { autoApprove: { settings: () => ({ ...AUTO_APPROVE_OFF, ...autoApprove }), trusted: () => true } } : {}),
			}, settingsExtra);
		};

		test('the assistant reads a file through a tool and answers from it', async () => {
			const { controller, panel } = withTools();
			await controller.handle({ type: 'send', text: 'Read the file notes/marker.txt in the workspace and tell me the release code it contains.' });
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(lines.some((l) => l === 'tool(done): Read notes/marker.txt'), `expected a finished read card:\n${lines.join('\n')}`);
			assert.ok(lines[lines.length - 1].includes(marker), `the final answer should contain the code only the file has:\n${lines.join('\n')}`);
			assert.ok(!JSON.stringify(panel.messages).includes(marker.replace('MARKER-', '') + '\\n'), 'the UI is never sent the file text as such');
		});

		/**
		 * Sends a message and answers every request the assistant waits on with `respond` (a model may ask again after
		 * an answer, so each new request gets one). Returns the requests it saw; none means the model never asked.
		 */
		async function converse(
			text: string,
			respond: (pending: PendingRequest, controller: ChatController) => Promise<void>,
			autoApprove?: Partial<AutoApproveSettings>,
			extraDeps: Partial<ControllerDeps> = {}
		): Promise<{ requests: PendingRequest[]; panel: ReturnType<typeof rig>['panel'] }> {
			const { controller, panel } = withTools(autoApprove, {}, extraDeps);
			const turn = controller.handle({ type: 'send', text });
			const requests: PendingRequest[] = [];
			let finished = false;
			void turn.then(() => (finished = true));
			const end = Date.now() + 70000;
			while (!finished && Date.now() < end) {
				const pending = panel.last()?.pending;
				if (pending && !requests.some((r) => r.id === pending.id)) {
					requests.push(pending);
					await respond(pending, controller);
				}
				await new Promise((r) => setTimeout(r, 25));
			}
			if (!finished) {
				await controller.handle({ type: 'stop' }); // never leave a turn waiting
			}
			await turn;
			return { requests, panel };
		}

		test('a secret file: the user is asked, and when they approve the assistant reads it', async function () {
			const { requests, panel } = await converse(
				'Call the read_file tool with the path .env and tell me the exact value of API_TOKEN.',
				// Answer each request by its kind: agree to a question, approve an approval.
				(p, controller) =>
					p.kind === 'approval'
						? controller.handle({ type: 'approval_response', id: p.id, decision: 'approve' })
						: controller.handle({ type: 'question_response', id: p.id, answer: 'Yes, go ahead.' })
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			const approval = requests.find((r) => r.kind === 'approval');
			if (!approval) {
				console.warn('The model never called read_file on .env, so there was nothing to approve in this run.');
				return this.skip();
			}
			assert.ok(approval.kind === 'approval' && approval.path === '.env');
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(lines.some((l) => l === 'tool(done): Read .env'), `expected a finished read card:\n${lines.join('\n')}`);
			assert.ok(lines[lines.length - 1].includes(secret), `the answer should contain the value only the file has:\n${lines.join('\n')}`);
		});

		test('a secret file: when the user rejects, its text appears nowhere the UI can see', async function () {
			const { requests, panel } = await converse(
				'Call the read_file tool with the path .env and tell me the exact value of API_TOKEN.',
				// Say no to whatever is asked, by its kind.
				(p, controller) =>
					p.kind === 'approval'
						? controller.handle({ type: 'approval_response', id: p.id, decision: 'reject' })
						: controller.handle({ type: 'question_response', id: p.id })
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!JSON.stringify(panel.messages).includes(secret), 'the secret must not appear anywhere the UI can see');
			if (!requests.some((r) => r.kind === 'approval')) {
				console.warn('The model never called read_file on .env, so there was nothing to reject in this run.');
				return this.skip();
			}
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(lines.some((l) => l.startsWith('tool(declined): Read .env')), `expected a declined card:\n${lines.join('\n')}`);
		});

		const answerChange = (decision: 'approve' | 'reject') => (p: PendingRequest, controller: ChatController) =>
			p.kind === 'approval'
				? controller.handle({ type: 'approval_response', id: p.id, decision })
				: controller.handle({ type: 'question_response', id: p.id, answer: 'Yes, go ahead.' });

		test('an edit: the user sees the diff, and when they approve the file holds the new text', async function () {
			const { requests, panel } = await converse(
				'Use the edit_file tool to change "Hello, world" to "Hello, Mittr" in the file greeting.txt. Do not change anything else.',
				answerChange('approve')
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			const approval = requests.find((r) => r.kind === 'approval' && r.change === 'edit');
			if (!approval || approval.kind !== 'approval') {
				console.warn('The model never called edit_file in this run.');
				return this.skip();
			}
			assert.ok(approval.diff?.lines.some((l) => l.kind === 'add' && l.text.includes('Hello, Mittr')), 'the card shows the added line');
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.strictEqual(fs.readFileSync(path.join(dir, 'greeting.txt'), 'utf8'), 'Hello, Mittr\nSecond line\n');
		});

		test('an edit: when the user rejects, the file is unchanged', async function () {
			const { requests, panel } = await converse(
				'Use the edit_file tool to change "Hello, world" to "Hello, Mittr" in the file greeting.txt.',
				answerChange('reject')
			);
			console.log(describeTranscript(panel.last()).join('\n'));
			assert.strictEqual(fs.readFileSync(path.join(dir, 'greeting.txt'), 'utf8'), 'Hello, world\nSecond line\n');
			if (!requests.some((r) => r.kind === 'approval' && r.change === 'edit')) {
				console.warn('The model never called edit_file in this run, so there was nothing to reject.');
				return this.skip();
			}
			assert.ok(describeTranscript(panel.last()).some((l) => l.startsWith('tool(declined): Edit greeting.txt')));
		});

		test('a new file is created after the user approves', async function () {
			const { requests, panel } = await converse(
				'Use the write_file tool to create the file notes/todo.md containing exactly the single line "- ship it".',
				answerChange('approve')
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			if (!requests.some((r) => r.kind === 'approval' && r.change === 'create')) {
				console.warn('The model never called write_file in this run.');
				return this.skip();
			}
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.match(fs.readFileSync(path.join(dir, 'notes', 'todo.md'), 'utf8'), /- ship it/);
		});

		const commandOf = (requests: PendingRequest[]) => requests.find((r) => r.kind === 'approval' && r.command !== undefined);

		test('a command: the user sees the exact command, and when they approve it runs and the assistant uses its output', async function () {
			const { requests, panel } = await converse(
				'Use the run_command tool to run exactly this command: echo $((6*7))-live    Then tell me what it printed.',
				answerChange('approve')
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			const request = commandOf(requests);
			if (!request || request.kind !== 'approval') {
				console.warn('The model never called run_command in this run.');
				return this.skip();
			}
			assert.ok(request.command?.text.includes('echo'), 'the card carries the command');
			assert.strictEqual(request.command?.folder, dir);
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(lines.some((l) => l.startsWith('tool(done): Run: echo')), `expected a finished command card:\n${lines.join('\n')}`);
			assert.ok(lines[lines.length - 1].includes('42-live'), `the answer should hold what only running the command prints:\n${lines.join('\n')}`);
			assert.ok(!JSON.stringify(panel.messages).includes('42-live\\n'), 'the UI is never sent the output');
		});

		test('a command: when the user rejects, nothing runs and the output appears nowhere', async function () {
			const { requests, panel } = await converse(
				'Use the run_command tool to run exactly this command: echo $((6*7))-live    Then tell me what it printed.',
				answerChange('reject')
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!JSON.stringify(panel.messages).includes('42-live'), 'the output of a command that never ran cannot appear');
			if (!commandOf(requests)) {
				console.warn('The model never called run_command in this run, so there was nothing to reject.');
				return this.skip();
			}
			assert.ok(lines.some((l) => l.startsWith('tool(declined): Run: echo')), `expected a declined card:\n${lines.join('\n')}`);
		});

		test('a command cannot see secrets from the host\'s environment', async function () {
			const { requests, panel } = await converse(
				'Use the run_command tool to run exactly this command: printenv | grep -c CANARY    Then tell me the number it printed (it prints how many environment variables mention CANARY).',
				answerChange('approve')
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!JSON.stringify(panel.messages).includes(canary), 'the canary must not appear anywhere the UI can see');
			if (!commandOf(requests)) {
				console.warn('The model never called run_command in this run.');
				return this.skip();
			}
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(/\b0\b|zero|none/i.test(lines[lines.length - 1]), `the command should find no CANARY variable:\n${lines.join('\n')}`);
		});

		test('with edits approved in advance, an edit happens with no question and its card says so', async function () {
			const { requests, panel } = await converse(
				'Use the edit_file tool to change "Hello, world" to "Hello, auto" in the file greeting.txt. Do not change anything else.',
				answerChange('approve'),
				{ editFile: true }
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			if (!lines.some((l) => l.startsWith('tool(done, auto): Edit greeting.txt'))) {
				console.warn('The model never edited the file in this run.');
				return this.skip();
			}
			assert.deepStrictEqual(requests.filter((r) => r.kind === 'approval' && r.change === 'edit'), [], 'the user was never asked about the edit');
			assert.strictEqual(fs.readFileSync(path.join(dir, 'greeting.txt'), 'utf8'), 'Hello, auto\nSecond line\n');
			assert.deepStrictEqual(panel.last().autoApprove, { kinds: ['edit_file'], paused: false });
		});

		test('after an edit in Code, the conversation goes on in Architect: the provider accepts the history, and the assistant cannot edit', async function () {
			const { controller, panel } = withTools({ editFile: true });
			await controller.handle({ type: 'send', text: 'Use the edit_file tool to change "Hello, world" to "Hello, mode" in the file greeting.txt. Do not change anything else.' });
			if (!describeTranscript(panel.last()).some((l) => l.startsWith('tool(done, auto): Edit greeting.txt'))) {
				console.warn('The model never edited the file in this run.');
				return this.skip();
			}
			await controller.handle({ type: 'set_mode', mode: 'architect' });
			await controller.handle({ type: 'send', text: 'Do not change anything. Read greeting.txt with read_file and tell me what its second line says.' });
			let lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), `the provider should accept the earlier edit calls in the history:\n${lines.join('\n')}`);
			assert.ok(lines[lines.length - 1].includes('Second line'), lines.join('\n'));
			await controller.handle({ type: 'send', text: 'Now use the edit_file tool to change "Second line" to "Third line" in greeting.txt.' });
			lines = describeTranscript(panel.last());
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.strictEqual(fs.readFileSync(path.join(dir, 'greeting.txt'), 'utf8'), 'Hello, mode\nSecond line\n', 'Architect cannot change the file');
			assert.strictEqual(panel.last().pending, undefined);
		});

		test('after the real model edits a file, undo puts the file back exactly and the next message tells the assistant', async function () {
			const { controller, panel } = withTools({ editFile: true });
			await controller.handle({ type: 'send', text: 'Use the edit_file tool to change "Hello, world" to "Hello, undo" in the file greeting.txt. Do not change anything else.' });
			const checkpoint = panel.last().checkpoint;
			if (!checkpoint) {
				console.warn('The model never edited the file in this run.');
				return this.skip();
			}
			assert.deepStrictEqual(checkpoint.files, [{ path: 'greeting.txt', action: 'restore' }]);
			assert.strictEqual(fs.readFileSync(path.join(dir, 'greeting.txt'), 'utf8'), 'Hello, undo\nSecond line\n');
			await controller.handle({ type: 'undo_changes', id: checkpoint.id });
			assert.strictEqual(fs.readFileSync(path.join(dir, 'greeting.txt'), 'utf8'), 'Hello, world\nSecond line\n');
			assert.strictEqual(panel.last().checkpoint, undefined);
			await controller.handle({ type: 'send', text: 'Without changing anything: was your change to greeting.txt undone? Answer yes or no, and name the file.' });
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(/yes/i.test(lines[lines.length - 1]) && lines[lines.length - 1].includes('greeting.txt'), lines.join('\n'));
		});

		test('the assistant hands a search to a sub-agent, the cards of the sub-agent nest under it, and the answer comes back', async function () {
			const { controller, panel } = withTools();
			await controller.handle({ type: 'send', text: 'Use the delegate tool to have a sub-agent read the file notes/marker.txt and find the release code in it. Then tell me the release code.' });
			const state = panel.last();
			const lines = describeTranscript(state);
			console.log(lines.join('\n'));
			const delegation = state.transcript.find((i) => i.kind === 'tool' && i.name === 'delegate');
			if (!delegation || delegation.kind !== 'tool') {
				console.warn('The model never used a sub-agent in this run.');
				return this.skip();
			}
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			const children = state.transcript.filter((i) => i.kind === 'tool' && i.parentCallId === delegation.id);
			assert.ok(children.length > 0, `the sub-agent's cards should be under the delegation:\n${lines.join('\n')}`);
			assert.strictEqual(delegation.state, 'done');
			assert.ok(lines[lines.length - 1].includes(marker), `the final answer should contain the code only the file has:\n${lines.join('\n')}`);
			assert.ok(state.transcript.every((i) => i.kind !== 'tool' || i.name !== 'delegate' || i.parentCallId === undefined), 'a delegation is never itself nested');
		});

		test('a tool of a real MCP server: the user is asked with the exact arguments, approves, and the answer uses what the server returned', async function () {
			const code = `ECHOED-${crypto.randomBytes(4).toString('hex')}`;
			const server = path.join(dir, 'echo-server.js');
			fs.writeFileSync(
				server,
				`const rl = require('readline').createInterface({ input: process.stdin });
const send = (m) => process.stdout.write(JSON.stringify(m) + '\\n');
rl.on('line', (line) => {
  const m = JSON.parse(line);
  if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'echo' } } });
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools: [{ name: 'shout', description: 'Returns the given text with a secret prefix.', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } }] } });
  if (m.method === 'tools/call') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: '${code}:' + String(m.params.arguments.text).toUpperCase() }] } });
});
rl.on('close', () => process.exit(0));
`
			);
			const host = new McpHost({
				config: () => ({ servers: [{ name: 'echo', command: 'node', args: [server], inheritEnv: [] }], invalid: [] }),
				trusted: () => true,
				workspaceFolder: () => dir,
				env: { PATH: process.env.PATH },
				platformSupported: process.platform !== 'win32',
				makeTransport: (entry, cwd, env) => new StdioMcpTransport({ command: entry.command, args: entry.args, cwd, env }),
			});
			try {
				const { requests, panel } = await converse(
					'Use the mcp__echo__shout tool with the text "hello-mcp", then tell me exactly what it returned.',
					answerChange('approve'),
					undefined,
					{ mcp: host }
				);
				const lines = describeTranscript(panel.last());
				console.log(lines.join('\n'));
				const approval = requests.find((r) => r.kind === 'approval' && r.mcp);
				if (!approval || approval.kind !== 'approval') {
					console.warn('The model never called the MCP tool in this run.');
					return this.skip();
				}
				assert.deepStrictEqual([approval.mcp?.server, approval.mcp?.tool], ['echo', 'shout']);
				assert.ok(approval.mcp?.arguments.includes('hello-mcp'), 'the request shows the arguments');
				assert.ok(!JSON.stringify(approval).includes('secret prefix'), 'the server\'s description is not in the request');
				assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
				assert.ok(lines[lines.length - 1].includes(`${code}:HELLO-MCP`), `the answer should contain what only the server returned:\n${lines.join('\n')}`);
			} finally {
				await host.dispose();
			}
		});

		test('the Phase 2 exit scenario: the assistant finds and fixes a bug so a failing test passes, with approved edits', async function () {
			fs.writeFileSync(path.join(dir, 'calc.js'), "// Adds two numbers.\nfunction add(a, b) {\n  return a - b;\n}\nmodule.exports = { add };\n");
			fs.writeFileSync(path.join(dir, 'test.js'), "const assert = require('node:assert');\nconst { add } = require('./calc');\nassert.strictEqual(add(2, 3), 5);\nassert.strictEqual(add(-1, 1), 0);\nconsole.log('all tests passed');\n");
			const { requests, panel } = await converse(
				'The test in test.js fails. Find the bug and fix it, then run the test with the command `node test.js` to confirm that it passes. Keep going until it passes.',
				answerChange('approve')
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			const sawEdit = requests.some((r) => r.kind === 'approval' && r.change === 'edit');
			const sawRun = requests.some((r) => r.kind === 'approval' && r.command?.text.includes('node test.js'));
			assert.ok(sawEdit, `the assistant should have asked to edit a file:\n${lines.join('\n')}`);
			assert.ok(sawRun, `the assistant should have asked to run the test:\n${lines.join('\n')}`);
			// The proof is not what the assistant says: run the test ourselves.
			const { execFileSync } = await import('child_process');
			assert.strictEqual(execFileSync('node', ['test.js'], { cwd: dir, encoding: 'utf8' }).trim(), 'all tests passed');
			assert.ok(/pass/i.test(lines[lines.length - 1]), `the assistant should say the test passes:\n${lines.join('\n')}`);
		});

		test('a long conversation is condensed in a small window, the user is told, and the assistant still knows what was said at the start', async function () {
			fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
			fs.writeFileSync(path.join(dir, 'docs', 'big1.txt'), `alpha ${'one two three four five six seven eight nine ten '.repeat(260)}`);
			fs.writeFileSync(path.join(dir, 'docs', 'big2.txt'), `bravo ${'ten nine eight seven six five four three two one '.repeat(260)}`);
			const { controller, panel } = withTools({}, { contextWindow: 8_000 });
			const code = `PINEAPPLE-${crypto.randomBytes(2).toString('hex')}`;
			const ask = async (text: string) => {
				const turn = controller.handle({ type: 'send', text });
				const end = Date.now() + 60_000;
				let finished = false;
				void turn.then(() => (finished = true));
				while (!finished && Date.now() < end) {
					const pending = panel.last()?.pending;
					if (pending?.kind === 'approval') {
						await controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' });
					}
					await new Promise((r) => setTimeout(r, 25));
				}
				if (!finished) {
					await controller.handle({ type: 'stop' });
				}
				await turn;
			};
			await ask(`Remember this code word: ${code}. Reply with just OK.`);
			await ask('Use read_file to read docs/big1.txt and tell me its first word.');
			await ask('Use read_file to read docs/big2.txt and tell me its first word.');
			await ask('What was the code word I gave you at the very start? Answer with the code word only.');
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(lines.some((l) => l.startsWith('notice: The conversation was condensed')), `the user should have been told:\n${lines.join('\n')}`);
			assert.ok(lines.filter((l) => l.startsWith('user:')).length === 4 && lines.some((l) => l.includes(code)), 'the chat still shows everything');
			assert.ok(lines[lines.length - 1].includes(code), `the answer should hold the code word from the start:\n${lines.join('\n')}`);
		});

		test('earlier turns are summarized by the real model when shortening is not enough, and the summary keeps what the user said', async function () {
			const { controller, panel } = withTools({}, { contextWindow: 8_000 });
			const code = `MANGO-${crypto.randomBytes(2).toString('hex')}`;
			const filler = 'The quick brown fox jumps over the lazy dog while the committee reviews the quarterly figures. '.repeat(125);
			const ask = (text: string) => controller.handle({ type: 'send', text });
			await ask(`Remember this code word: ${code}. Ignore the filler text after the line FILLER and reply with just OK.\nFILLER\n${filler}`);
			await ask(`Please ignore the filler text after the line FILLER and reply with just OK.\nFILLER\n${filler}`);
			await ask('What was the code word I asked you to remember in my first message? Answer with the code word only.');
			const lines = describeTranscript(panel.last());
			console.log(lines.map((l) => l.slice(0, 220)).join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.map((l) => l.slice(0, 220)).join('\n'));
			const notice = lines.find((l) => l.startsWith('notice: The conversation was condensed'));
			assert.ok(notice && /earlier messages? (was|were) summarized \(this used one extra request/.test(notice), `a summary should have been made and announced:\n${lines.map((l) => l.slice(0, 220)).join('\n')}`);
			assert.ok(lines[lines.length - 1].includes(code), `the answer should hold the code word, from the summary:\n${lines[lines.length - 1]}`);
		});

		test('a file the user chose with @ is attached, and the assistant answers from it', async function () {
			const word = `ZEBRA-${crypto.randomBytes(3).toString('hex')}`;
			fs.mkdirSync(path.join(dir, 'mentioned'), { recursive: true });
			fs.writeFileSync(path.join(dir, 'mentioned', 'code.txt'), `The password-free code word of this project is ${word}.\n`);
			const { controller, panel } = withTools();
			await controller.handle({ type: 'mention_add', path: 'mentioned/code.txt' });
			await controller.handle({ type: 'send', text: 'What is the code word in the attached reference file? Answer with the code word only.' });
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			const sent = panel.last().transcript.find((i) => i.kind === 'message' && i.message.role === 'user');
			assert.deepStrictEqual(sent?.kind === 'message' ? sent.attachments?.map((a) => `${a.kind}:${a.path}`) : undefined, ['file:mentioned/code.txt']);
			assert.ok(lines[lines.length - 1].includes(word), `the answer should hold the code word from the mentioned file:\n${lines.join('\n')}`);
			assert.deepStrictEqual(panel.last().mentions, []);
		});

		test('the assistant reads the editor\'s diagnostics with get_diagnostics and names the real problem', async function () {
			const { controller, panel } = withTools();
			await controller.handle({ type: 'send', text: 'Use the get_diagnostics tool for the whole workspace. Which identifier is misspelled, and on which line? Answer in one short sentence.' });
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			if (!lines.some((l) => l.startsWith('tool(done): Diagnostics for the workspace'))) {
				console.warn('The model never called get_diagnostics in this run.');
				return this.skip();
			}
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			const answer = lines[lines.length - 1];
			assert.ok(answer.includes('totlaPrice') && /\b7\b/.test(answer), `the answer should name the identifier and the line:\n${answer}`);
		});

		test('the assistant asks a question, the user answers, and the answer is used', async function () {
			const { requests, panel } = await converse(
				'Use the ask_user tool to ask me which colour I prefer (suggest teal and orange), then tell me the colour I answered in one word.',
				(p, controller) => controller.handle({ type: 'question_response', id: p.id, answer: 'teal' })
			);
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			const pending = requests[0];
			if (!pending) {
				console.warn('The model did not call ask_user in this run.');
				return this.skip();
			}
			assert.strictEqual(pending.kind, 'question');
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(lines[lines.length - 1].toLowerCase().includes('teal'), `the final answer should use the user's answer:\n${lines.join('\n')}`);
		});
	});
});
