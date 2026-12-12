import * as assert from 'assert';
import { SETTING_KEYS, type SettingKey, type SettingValue } from '@mittr/protocol';
import { MIN_CONTEXT_WINDOW } from '../agent-config';
import { SETTINGS_MIN_CONTEXT_WINDOW, checkSetting, confirmationFor, lockedWhileRunning, needsConfirmation } from '../settings-rules';

const ok = (key: SettingKey, value: unknown): boolean => checkSetting(key, value).ok;
const reason = (key: SettingKey, value: unknown): string => {
	const result = checkSetting(key, value);
	return result.ok ? '' : result.reason;
};

suite('settings rules', () => {
	test('suggestions are a boolean, locked during a turn and need no confirmation', () => {
		assert.ok(ok('suggestions.enabled', true));
		assert.ok(ok('suggestions.enabled', false));
		assert.ok(!ok('suggestions.enabled', 'true'));
		assert.strictEqual(lockedWhileRunning('suggestions.enabled'), true);
		assert.strictEqual(needsConfirmation('suggestions.enabled', false, true), false);
	});
	test('the context window minimum is the one the agent uses', () => {
		assert.strictEqual(SETTINGS_MIN_CONTEXT_WINDOW, MIN_CONTEXT_WINDOW);
	});

	test('environment: only the three names', () => {
		for (const name of ['prod', 'dev', 'local']) {
			assert.strictEqual(ok('mittr.environment', name), true);
		}
		for (const bad of ['', 'staging', 'https://evil.example.com', 'PROD', 5]) {
			assert.strictEqual(ok('mittr.environment', bad), false, String(bad));
		}
	});

	test('base URL: empty, https, or http for localhost', () => {
		for (const key of ['anthropic.baseUrl', 'openaiCompatible.baseUrl'] as const) {
			for (const good of ['', 'https://api.example.com/v1', 'http://localhost:11434/v1', 'http://127.0.0.1:8080', 'http://[::1]:8080/v1']) {
				assert.strictEqual(ok(key, good), true, good);
			}
			for (const bad of ['http://example.com', 'ftp://example.com', 'example.com', 'https://user:pw@example.com', 'https://a b.com', 'javascript:alert(1)', 'http://localhost.evil.com']) {
				assert.strictEqual(ok(key, bad), false, bad);
			}
		}
	});

	test('base URL: surrounding space is trimmed, and the stored value is the trimmed one', () => {
		const result = checkSetting('anthropic.baseUrl', '  https://api.example.com  ');
		assert.deepStrictEqual(result, { ok: true, value: 'https://api.example.com' });
	});

	test('step limit and context window: whole numbers at or above the minimum, never rounded', () => {
		assert.strictEqual(ok('maxSteps', 1), true);
		assert.strictEqual(ok('maxSteps', 25), true);
		assert.strictEqual(ok('maxSteps', 0), false);
		assert.strictEqual(ok('maxSteps', -3), false);
		assert.strictEqual(ok('maxSteps', 2.5), false);
		assert.match(reason('maxSteps', 2.5), /whole number/);
		assert.strictEqual(ok('contextWindow', 4000), true);
		assert.strictEqual(ok('contextWindow', 3999), false);
		assert.strictEqual(ok('contextWindow', 100000.5), false);
		assert.match(reason('contextWindow', 3999), /at least 4000/);
	});

	test('switches take only true or false', () => {
		for (const key of ['history.enabled', 'autoApprove.editFile', 'autoApprove.createFile'] as const) {
			assert.strictEqual(ok(key, true), true);
			assert.strictEqual(ok(key, false), true);
			assert.strictEqual(ok(key, 'true'), false);
			assert.strictEqual(ok(key, 1), false);
		}
	});

	test('commands: simple entries only, at most 50, no duplicates', () => {
		assert.strictEqual(ok('autoApprove.commands', []), true);
		assert.strictEqual(ok('autoApprove.commands', ['npm test', 'git status']), true);
		for (const bad of ['npm test && rm -rf x', 'echo $(id)', 'ls | sh', 'a > b', '', ' npm test', 'npm test ', 'a\nb', 'x'.repeat(201)]) {
			assert.strictEqual(ok('autoApprove.commands', [bad]), false, JSON.stringify(bad));
		}
		assert.strictEqual(ok('autoApprove.commands', ['npm test', 'npm test']), false);
		const fifty = Array.from({ length: 50 }, (_, i) => `cmd${i}`);
		assert.strictEqual(ok('autoApprove.commands', fifty), true);
		assert.strictEqual(ok('autoApprove.commands', [...fifty, 'one-more']), false);
		assert.match(reason('autoApprove.commands', [...fifty, 'one-more']), /full/);
	});

	test('a key that is not on the list is refused', () => {
		assert.strictEqual(checkSetting('mcp.servers' as SettingKey, {}).ok, false);
		assert.strictEqual(checkSetting('provider' as SettingKey, 'mittr').ok, false);
	});

	test('a checked list is a copy', () => {
		const input = ['npm test'];
		const result = checkSetting('autoApprove.commands', input);
		input.push('rm x');
		assert.deepStrictEqual(result.ok && result.value, ['npm test']);
	});

	test('needsConfirmation: true for every widening change', () => {
		assert.strictEqual(needsConfirmation('autoApprove.editFile', false, true), true);
		assert.strictEqual(needsConfirmation('autoApprove.editFile', undefined, true), true);
		assert.strictEqual(needsConfirmation('autoApprove.createFile', false, true), true);
		assert.strictEqual(needsConfirmation('autoApprove.commands', [], ['npm test']), true);
		assert.strictEqual(needsConfirmation('autoApprove.commands', ['npm test'], ['npm test', 'git status']), true);
		assert.strictEqual(needsConfirmation('autoApprove.commands', ['npm test'], ['npm run build']), true);
		assert.strictEqual(needsConfirmation('anthropic.baseUrl', '', 'https://x.example'), true);
		assert.strictEqual(needsConfirmation('openaiCompatible.baseUrl', 'https://a.example', 'https://b.example'), true);
		assert.strictEqual(needsConfirmation('mittr.environment', 'prod', 'dev'), true);
	});

	test('needsConfirmation: false for off, remove and clear', () => {
		assert.strictEqual(needsConfirmation('autoApprove.editFile', true, false), false);
		assert.strictEqual(needsConfirmation('autoApprove.createFile', true, false), false);
		assert.strictEqual(needsConfirmation('autoApprove.commands', ['a', 'b'], ['a']), false);
		assert.strictEqual(needsConfirmation('autoApprove.commands', ['a'], []), false);
		assert.strictEqual(needsConfirmation('anthropic.baseUrl', 'https://x.example', ''), false);
		assert.strictEqual(needsConfirmation('autoApprove.editFile', true, true), false);
	});

	test('needsConfirmation: the Behavior settings never ask', () => {
		assert.strictEqual(needsConfirmation('history.enabled', false, true), false);
		assert.strictEqual(needsConfirmation('maxSteps', 25, 100), false);
		assert.strictEqual(needsConfirmation('contextWindow', 4000, 200000), false);
	});

	test('the dialog names the setting, the old and the new value, and what it allows', () => {
		const request = confirmationFor('mittr.environment', 'prod', 'local');
		assert.match(request.detail, /Mittr server/);
		assert.match(request.detail, /Now: prod/);
		assert.match(request.detail, /New: local/);
		assert.match(request.detail, /sign in again/);
		const commands = confirmationFor('autoApprove.commands', ['a'], ['a', 'npm test']);
		assert.match(commands.detail, /Now: a\b/);
		assert.match(commands.detail, /New: a, npm test/);
		assert.match(confirmationFor('anthropic.baseUrl', '', 'https://x.example').detail, /Now: not set/);
		assert.match(confirmationFor('autoApprove.editFile', false, true).detail, /without asking/);
	});

	test('every setting that needs a dialog has its own text', () => {
		const samples: Array<[SettingKey, SettingValue | undefined, SettingValue]> = [
			['autoApprove.editFile', false, true],
			['autoApprove.createFile', false, true],
			['autoApprove.commands', [], ['npm test']],
			['anthropic.baseUrl', '', 'https://x.example'],
			['openaiCompatible.baseUrl', '', 'https://x.example'],
			['mittr.environment', 'prod', 'dev'],
		];
		const titles = new Set<string>();
		for (const [key, previous, next] of samples) {
			assert.strictEqual(needsConfirmation(key, previous, next), true, key);
			titles.add(confirmationFor(key, previous, next).title);
		}
		assert.ok(titles.size >= 5);
	});

	test('only the Behavior settings stay open while a reply runs', () => {
		const open = SETTING_KEYS.filter((key) => !lockedWhileRunning(key));
		assert.deepStrictEqual([...open].sort(), ['contextWindow', 'history.enabled', 'maxSteps']);
	});
});
