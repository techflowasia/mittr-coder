import * as assert from 'assert';
import type { PanelState } from '@mittr/protocol';
import { ChatController } from '../controller';
import { KeyStore } from '../keys';
import { resolveProvider } from '../provider-factory';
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

(live ? suite : suite.skip)(`Live chat (real provider: ${providerName})`, function () {
	this.timeout(60000);

	test('two turns against the real provider keep context', async () => {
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
		});
		await controller.handle({ type: 'ready' });
		await controller.handle({ type: 'send', text: 'Remember the word "pineapple". Reply with just OK.' });
		await controller.handle({ type: 'send', text: 'What word did I ask you to remember? One word.' });
		const state: PanelState = panel.last();
		const lines = state.transcript.map((i) => (i.kind === 'message' ? `${i.message.role}: ${i.message.content}` : `ERROR: ${i.text}`));
		console.log(lines.join('\n'));
		assert.ok(!lines.some((l) => l.startsWith('ERROR')), lines.join('\n'));
		assert.match(lines[lines.length - 1].toLowerCase(), /pineapple/);
	});
});
