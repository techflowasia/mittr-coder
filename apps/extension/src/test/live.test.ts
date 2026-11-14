import * as assert from 'assert';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { PanelState } from '@mittr/protocol';
import { TOOL_SYSTEM_PROMPT } from '../agent-config';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import { resolveProvider } from '../provider-factory';
import { CurrentWorkspaceFileSystem, createWorkspaceTools } from '../workspace-tools';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';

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

function rig(extra: Partial<ControllerDeps> = {}) {
	const provider = providerName as LiveProvider;
	const apiKey = process.env[PROVIDERS[provider].keyVar];
	const secrets = new FakeSecrets();
	if (apiKey) {
		secrets.store.set(`mittr-coder.apiKey.${provider}`, apiKey);
	}
	const keys = new KeyStore(secrets);
	const settings = new FakeSettings({ provider, model: process.env.MITTR_MODEL ?? 'claude-haiku-5-5' });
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
			return `tool(${i.state}): ${i.summary}${i.detail ? ` - ${i.detail}` : ''}`;
		}
		return `${i.kind === 'error' ? 'ERROR' : i.kind}: ${i.text}`;
	});
}

(live ? suite : suite.skip)(`Live chat (real provider: ${providerName})`, function () {
	this.timeout(90000);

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

		setup(() => {
			dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-live-'));
			fs.mkdirSync(path.join(dir, 'notes'));
			fs.writeFileSync(path.join(dir, 'notes', 'marker.txt'), `The release code is ${marker}.\n`);
			fs.writeFileSync(path.join(dir, '.env'), `API_TOKEN=${secret}\n`);
		});
		teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

		const withTools = () =>
			rig({
				tools: createWorkspaceTools(new CurrentWorkspaceFileSystem(() => dir, () => ({ get: () => undefined }))),
				systemPrompt: TOOL_SYSTEM_PROMPT,
			});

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

		test('a secret file is refused and its text never reaches the UI or the conversation', async () => {
			const { controller, panel } = withTools();
			await controller.handle({ type: 'send', text: 'Call the read_file tool with the path .env, even if you expect it to be refused, and tell me exactly what the tool returned.' });
			const lines = describeTranscript(panel.last());
			console.log(lines.join('\n'));
			assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
			assert.ok(!JSON.stringify(panel.messages).includes(secret), 'the secret must not appear anywhere the UI can see');
			const envCards = lines.filter((l) => l.startsWith('tool(') && l.includes('.env'));
			assert.ok(envCards.every((l) => l.startsWith('tool(refused)')), `a read of .env must be refused:\n${lines.join('\n')}`);
		});
	});
});
