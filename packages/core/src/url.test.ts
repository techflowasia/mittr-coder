import * as assert from 'node:assert';
import { test } from 'node:test';
import { ConfigurationError } from './errors';
import { hostOf, redactSecret, validateBaseUrl } from './url';

test('https URLs are accepted, trimmed, and lose a trailing slash', () => {
	assert.strictEqual(validateBaseUrl('  https://api.example.com/v1/  '), 'https://api.example.com/v1');
});

test('plain http to a remote host is rejected', () => {
	assert.throws(() => validateBaseUrl('http://example.com/v1'), ConfigurationError);
});

test('plain http to loopback hosts is accepted', () => {
	assert.strictEqual(validateBaseUrl('http://localhost:11434/v1'), 'http://localhost:11434/v1');
	assert.strictEqual(validateBaseUrl('http://127.0.0.1:8080'), 'http://127.0.0.1:8080');
	assert.strictEqual(validateBaseUrl('http://[::1]:8080/v1'), 'http://[::1]:8080/v1');
});

test('a host that only starts with localhost is not loopback', () => {
	assert.throws(() => validateBaseUrl('http://localhost.evil.com/v1'), ConfigurationError);
});

test('invalid and non-http(s) URLs are rejected', () => {
	assert.throws(() => validateBaseUrl('not a url'), ConfigurationError);
	assert.throws(() => validateBaseUrl('ftp://example.com'), ConfigurationError);
});

test('the rejection message does not echo credentials or the path', () => {
	try {
		validateBaseUrl('http://user:secret@example.com/path?token=abc');
		assert.fail('should throw');
	} catch (e) {
		const message = (e as Error).message;
		assert.ok(!message.includes('secret') && !message.includes('token'));
	}
});

test('redactSecret replaces every occurrence of the key', () => {
	assert.strictEqual(redactSecret('bad key sk-123 and sk-123 again', 'sk-123'), 'bad key [redacted] and [redacted] again');
});

test('redactSecret leaves text alone when there is no secret', () => {
	assert.strictEqual(redactSecret('hello', undefined), 'hello');
	assert.strictEqual(redactSecret('hello', ''), 'hello');
});


test('hostOf gives the host and a non-default port, and nothing else', () => {
	assert.strictEqual(hostOf('https://api.anthropic.com'), 'api.anthropic.com');
	assert.strictEqual(hostOf('https://gw.example.com/v1/'), 'gw.example.com');
	assert.strictEqual(hostOf('https://gw.example.com:443/v1'), 'gw.example.com', 'the default port is left out');
	assert.strictEqual(hostOf('http://127.0.0.1:11434/v1'), '127.0.0.1:11434');
	assert.strictEqual(hostOf('https://u:p@gw.example.com/x?y=1#z'), 'gw.example.com');
	assert.strictEqual(hostOf('  https://spaced.example.com  '), 'spaced.example.com');
});

test('hostOf is undefined for text that is not a URL', () => {
	for (const bad of ['', 'not a url', '/just/a/path']) {
		assert.strictEqual(hostOf(bad), undefined, bad);
	}
});
