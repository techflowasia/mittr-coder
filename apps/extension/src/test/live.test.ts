import * as assert from 'assert';
import type { PanelState } from '@mittr/protocol';
import { ChatController } from '../controller';
import { KeyStore } from '../keys';
import { resolveProvider } from '../provider-factory';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings } from './fakes';

// Real provider, real network. Runs only with MITTR_LIVE=1 and ANTHROPIC_AUTH_TOKEN set.
const live = process.env.MITTR_LIVE === '1' && !!process.env.ANTHROPIC_AUTH_TOKEN;

(live ? suite : suite.skip)('Live chat (real provider)', function () {
	this.timeout(60000);

	test('two turns against the real provider keep context', async () => {
		const secrets = new FakeSecrets();
		secrets.store.set('mittr-coder.apiKey.anthropic', process.env.ANTHROPIC_AUTH_TOKEN!);
		const keys = new KeyStore(secrets);
		const settings = new FakeSettings({ provider: 'anthropic', model: process.env.MITTR_MODEL ?? 'claude-haiku-5-5' });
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
