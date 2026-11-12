import * as assert from 'node:assert';
import { test } from 'node:test';
import { envConfigSource, resolveBaseUrl, type ConfigSource } from './config';
import { ConfigurationError } from './errors';

const base = { providerName: 'Anthropic', configKey: 'anthropic.baseUrl', envVarName: 'ANTHROPIC_BASE_URL' };
const config = (values: Record<string, string>): ConfigSource => ({ get: (k) => values[k] });

test('explicit value wins over host config and environment', () => {
	const url = resolveBaseUrl({
		...base,
		explicit: 'https://explicit.test',
		config: config({ 'anthropic.baseUrl': 'https://config.test' }),
		env: { ANTHROPIC_BASE_URL: 'https://env.test' },
	});
	assert.strictEqual(url, 'https://explicit.test');
});

test('host config is used when there is no explicit value', () => {
	const url = resolveBaseUrl({
		...base,
		config: config({ 'anthropic.baseUrl': 'https://config.test' }),
		env: { ANTHROPIC_BASE_URL: 'https://env.test' },
	});
	assert.strictEqual(url, 'https://config.test');
});

test('environment variable is used next', () => {
	assert.strictEqual(resolveBaseUrl({ ...base, env: { ANTHROPIC_BASE_URL: 'https://env.test/' } }), 'https://env.test');
});

test('built-in default is used last', () => {
	assert.strictEqual(resolveBaseUrl({ ...base, env: {}, defaultUrl: 'https://api.anthropic.com' }), 'https://api.anthropic.com');
});

test('blank values are skipped', () => {
	const url = resolveBaseUrl({
		...base,
		explicit: '   ',
		config: config({ 'anthropic.baseUrl': '' }),
		env: { ANTHROPIC_BASE_URL: 'https://env.test' },
	});
	assert.strictEqual(url, 'https://env.test');
});

test('no source and no default fails and names every source checked', () => {
	assert.throws(
		() => resolveBaseUrl({ ...base, providerName: 'OpenAI-compatible', env: {} }),
		(e: Error) =>
			e instanceof ConfigurationError &&
			e.message.includes('OpenAI-compatible') &&
			e.message.includes('explicit baseUrl option') &&
			e.message.includes('config key "anthropic.baseUrl"') &&
			e.message.includes('environment variable ANTHROPIC_BASE_URL')
	);
});

test('an insecure URL from the environment is rejected, not skipped', () => {
	assert.throws(
		() => resolveBaseUrl({ ...base, env: { ANTHROPIC_BASE_URL: 'http://example.com/v1' }, defaultUrl: 'https://api.anthropic.com' }),
		ConfigurationError
	);
});

test('an insecure explicit URL is rejected even when later sources are fine', () => {
	assert.throws(
		() => resolveBaseUrl({ ...base, explicit: 'http://example.com', env: { ANTHROPIC_BASE_URL: 'https://env.test' } }),
		ConfigurationError
	);
});

test('envConfigSource reads the given environment', () => {
	assert.strictEqual(envConfigSource({ A: 'x' }).get('A'), 'x');
	assert.strictEqual(envConfigSource({ A: 'x' }).get('B'), undefined);
});
