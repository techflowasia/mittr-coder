import * as assert from 'node:assert';
import { test } from 'node:test';
import { parseWebviewMessage, type WebviewToHost } from './index';

const valid: WebviewToHost[] = [
	{ type: 'ready' },
	{ type: 'send', text: 'Hi' },
	{ type: 'stop' },
	{ type: 'new_chat' },
	{ type: 'set_model', provider: 'anthropic', model: 'm1' },
	{ type: 'set_attachments', fileEnabled: true, selectionEnabled: false },
	{ type: 'fix_setup', action: 'set_key', provider: 'openai-compatible' },
	{ type: 'fix_setup', action: 'open_settings' },
];

for (const message of valid) {
	test(`accepts a valid ${message.type} message`, () => {
		const parsed = parseWebviewMessage(JSON.parse(JSON.stringify(message)));
		assert.strictEqual(parsed?.type, message.type);
	});
}

const invalid: Array<[string, unknown]> = [
	['non-object', 'send'],
	['null', null],
	['array', []],
	['missing type', {}],
	['unknown type', { type: 'rm_rf' }],
	['send without text', { type: 'send' }],
	['send with wrong text type', { type: 'send', text: 5 }],
	['set_model with unknown provider', { type: 'set_model', provider: 'x', model: 'm' }],
	['set_model with wrong model type', { type: 'set_model', provider: 'anthropic', model: 1 }],
	['set_attachments with wrong types', { type: 'set_attachments', fileEnabled: 'yes', selectionEnabled: false }],
	['fix_setup with unknown action', { type: 'fix_setup', action: 'format_disk' }],
	['fix_setup with bad provider', { type: 'fix_setup', action: 'set_key', provider: 'nope' }],
];

for (const [name, raw] of invalid) {
	test(`rejects ${name}`, () => {
		assert.strictEqual(parseWebviewMessage(raw), undefined);
	});
}

test('send keeps only the known fields', () => {
	const parsed = parseWebviewMessage({ type: 'send', text: 'Hi', apiKey: 'sk-secret' });
	assert.deepStrictEqual(parsed, { type: 'send', text: 'Hi' });
});
