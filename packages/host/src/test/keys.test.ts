import * as assert from 'assert';
import { KeyStore, redactKey, runClearKeyFlow, runSetKeyFlow, secretName } from '../keys';
import { FakePrompt, FakeSecrets } from './fakes';

suite('API key storage', () => {
	test('saves a key in secret storage under a per-provider name', async () => {
		const secrets = new FakeSecrets();
		const store = new KeyStore(secrets);
		const saved = await runSetKeyFlow(store, new FakePrompt('anthropic', ' sk-ant-1 '));
		assert.strictEqual(saved, true);
		assert.strictEqual(secrets.store.get(secretName('anthropic')), 'sk-ant-1');
		assert.strictEqual(secrets.store.size, 1);
	});

	test('keys are per provider', async () => {
		const store = new KeyStore(new FakeSecrets());
		await store.set('anthropic', 'sk-ant-1');
		assert.strictEqual(await store.get('openai-compatible'), undefined);
	});

	test('a cancelled or empty prompt changes nothing', async () => {
		const secrets = new FakeSecrets();
		const store = new KeyStore(secrets);
		await store.set('anthropic', 'old');
		assert.strictEqual(await runSetKeyFlow(store, new FakePrompt('anthropic', undefined)), false);
		assert.strictEqual(await runSetKeyFlow(store, new FakePrompt('anthropic', '   ')), false);
		assert.strictEqual(await runSetKeyFlow(store, new FakePrompt(undefined, 'x')), false);
		assert.strictEqual(await store.get('anthropic'), 'old');
	});

	test('clear removes the key', async () => {
		const store = new KeyStore(new FakeSecrets());
		await store.set('anthropic', 'sk-ant-1');
		await runClearKeyFlow(store, new FakePrompt('anthropic', undefined));
		assert.strictEqual(await store.get('anthropic'), undefined);
	});

	test('status holds booleans only, never key material', async () => {
		const store = new KeyStore(new FakeSecrets());
		await store.set('anthropic', 'sk-ant-secret-value');
		const status = await store.status();
		assert.deepStrictEqual(status, [
			{ provider: 'anthropic', keyPresent: true },
			{ provider: 'openai-compatible', keyPresent: false },
		]);
		assert.ok(!JSON.stringify(status).includes('sk-ant'));
	});

	test('the set-key message never echoes the key', async () => {
		const ui = new FakePrompt('anthropic', 'sk-ant-secret-value');
		await runSetKeyFlow(new KeyStore(new FakeSecrets()), ui);
		assert.ok(ui.infos.every((m) => !m.includes('sk-ant')));
	});

	test('redacts a key echoed in an error message', () => {
		assert.strictEqual(redactKey('bad key sk-ant-1 rejected', 'sk-ant-1'), 'bad key [redacted] rejected');
	});
});
