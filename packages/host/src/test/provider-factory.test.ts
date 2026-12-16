import * as assert from 'assert';
import { mockFetch } from '@mittr/core/testing';
import { KeyStore } from '../keys';
import { resolveProvider } from '../provider-factory';
import { FakeSecrets, FakeSettings } from './fakes';

async function drain(it: AsyncIterable<unknown>): Promise<void> {
	try {
		for await (const _ of it) {
			// consume
		}
	} catch {
		// the mock answers with an empty body; only the request matters here
	}
}

suite('Provider factory', () => {
	test('anthropic without a key reports a missing key', async () => {
		const result = await resolveProvider('anthropic', 'm1', {
			settings: new FakeSettings(),
			keys: new KeyStore(new FakeSecrets()),
			env: {},
		});
		assert.deepStrictEqual(result, { ok: false, issue: { kind: 'missing_key', provider: 'anthropic' } });
	});

	test('anthropic with a key builds a provider that uses the configured base URL', async () => {
		const secrets = new FakeSecrets();
		const keys = new KeyStore(secrets);
		await keys.set('anthropic', 'sk-ant-1');
		const mock = mockFetch([]);
		const result = await resolveProvider('anthropic', 'm1', {
			settings: new FakeSettings({ 'anthropic.baseUrl': 'https://proxy.example.com' }),
			keys,
			fetch: mock.fetch,
			env: {},
		});
		assert.ok(result.ok);
		await drain(result.provider.stream({ model: 'm1', messages: [] }, new AbortController().signal));
		assert.ok(mock.calls[0].url.startsWith('https://proxy.example.com'));
		assert.strictEqual(mock.calls[0].headers['x-api-key'], 'sk-ant-1');
		assert.strictEqual(new Headers(mock.calls[0].headers).has('X-Mittr-Client'), false);
	});

	test('missing model is reported', async () => {
		const keys = new KeyStore(new FakeSecrets());
		await keys.set('anthropic', 'sk-ant-1');
		const result = await resolveProvider('anthropic', '  ', { settings: new FakeSettings(), keys, env: {} });
		assert.deepStrictEqual(result, { ok: false, issue: { kind: 'missing_model' } });
	});

	test('openai-compatible without any base URL names the setting to fill in', async () => {
		const result = await resolveProvider('openai-compatible', 'm1', {
			settings: new FakeSettings(),
			keys: new KeyStore(new FakeSecrets()),
			env: {},
		});
		assert.deepStrictEqual(result, {
			ok: false,
			issue: { kind: 'missing_base_url', setting: 'mittrCoder.openaiCompatible.baseUrl' },
		});
	});

	test('openai-compatible on a local URL works without a key and sends no authorization header', async () => {
		const mock = mockFetch([]);
		const result = await resolveProvider('openai-compatible', 'm1', {
			settings: new FakeSettings({ 'openaiCompatible.baseUrl': 'http://localhost:11434/v1' }),
			keys: new KeyStore(new FakeSecrets()),
			fetch: mock.fetch,
			env: {},
		});
		assert.ok(result.ok);
		await drain(result.provider.stream({ model: 'm1', messages: [] }, new AbortController().signal));
		assert.strictEqual(mock.calls[0].headers['authorization'], undefined);
		assert.strictEqual(new Headers(mock.calls[0].headers).has('X-Mittr-Client'), false);
	});

	test('an insecure base URL is reported as an error, not as missing', async () => {
		const result = await resolveProvider('openai-compatible', 'm1', {
			settings: new FakeSettings({ 'openaiCompatible.baseUrl': 'http://example.com/v1' }),
			keys: new KeyStore(new FakeSecrets()),
			env: {},
		});
		assert.ok(!result.ok && 'error' in result);
	});
});
