import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { readAutoApproveSettings } from '../auto-approve';
import { secretName } from '../keys';
import { readMcpConfig } from '../mcp-config';
import { historyEnabled, inspectFrom, loadConfig, lookup, openAiKeyVariable, settingsFrom } from '../node/config';
import { EnvSecrets, keyVariable, setupActions } from '../node/env-secrets';
import { configDir, historyDir, stateDir } from '../node/paths';

let dir: string;
const write = (name: string, text: string, mode = 0o600) => {
	const file = path.join(dir, name);
	fs.writeFileSync(file, text, { mode });
	fs.chmodSync(file, mode);
	return file;
};
setup(() => {
	dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-cli-cfg-')));
});
teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

suite('Paths', () => {
	test('the config and state directories follow XDG when it is absolute, and fall back to the home folder', () => {
		assert.strictEqual(configDir({ XDG_CONFIG_HOME: '/x/cfg' }, '/home/u'), '/x/cfg/mittr');
		assert.strictEqual(configDir({}, '/home/u'), '/home/u/.config/mittr');
		assert.strictEqual(configDir({ XDG_CONFIG_HOME: 'relative' }, '/home/u'), '/home/u/.config/mittr');
		assert.strictEqual(stateDir({ XDG_STATE_HOME: '/x/st' }, '/home/u'), '/x/st/mittr');
		assert.strictEqual(stateDir({}, '/home/u'), '/home/u/.local/state/mittr');
	});

	test('a folder has its own history directory, the same every time and different for another folder', () => {
		const a = historyDir({}, '/work/a', '/home/u');
		assert.strictEqual(a, historyDir({}, '/work/a', '/home/u'));
		assert.notStrictEqual(a, historyDir({}, '/work/b', '/home/u'));
		assert.match(a, /^\/home\/u\/\.local\/state\/mittr\/[0-9a-f]{16}\/conversations$/);
	});
});

suite('Configuration file', () => {
	test('a missing file means defaults', () => {
		assert.deepStrictEqual(loadConfig(path.join(dir, 'none.json')), { ok: true, data: {}, exists: false });
	});

	test('a safe file is read, and nothing writes it', () => {
		const file = write('config.json', JSON.stringify({ provider: 'anthropic', model: 'm1', maxSteps: 10 }));
		const before = fs.readFileSync(file, 'utf8');
		const result = loadConfig(file);
		assert.ok(result.ok && result.exists && result.data.model === 'm1');
		assert.strictEqual(fs.readFileSync(file, 'utf8'), before);
	});

	test('a file that others can write is refused, with the way to fix it', () => {
		for (const mode of [0o666, 0o620, 0o602, 0o664]) {
			const result = loadConfig(write('config.json', '{}', mode));
			assert.ok(!result.ok && /can be changed by other users/.test(result.message) && /chmod go-w/.test(result.message), mode.toString(8));
		}
	});

	test('a file owned by someone else is refused', () => {
		const file = write('config.json', '{}');
		const result = loadConfig(file, (process.getuid?.() ?? 0) + 1);
		assert.ok(!result.ok && /not owned by you/.test(result.message));
	});

	test('a folder, invalid JSON, and JSON that is not an object are refused', () => {
		fs.mkdirSync(path.join(dir, 'adir'));
		assert.ok(!loadConfig(path.join(dir, 'adir')).ok);
		assert.ok(!loadConfig(write('bad.json', '{ not json')).ok);
		for (const text of ['[]', '"x"', '5', 'null']) {
			const result = loadConfig(write('o.json', text));
			assert.ok(!result.ok && /must hold a JSON object/.test(result.message), text);
		}
	});

	test('a link is followed to what it points at, and that file is checked', () => {
		const real = write('real.json', '{"model":"x"}');
		const link = path.join(dir, 'link.json');
		fs.symlinkSync(real, link);
		assert.ok(loadConfig(link).ok);
		fs.chmodSync(real, 0o666);
		assert.ok(!loadConfig(link).ok);
	});

	test('the messages never repeat what the file holds', () => {
		const result = loadConfig(write('bad.json', '{"secret":"TOPSECRET", nope'));
		assert.ok(!result.ok && !result.message.includes('TOPSECRET'));
	});
});

suite('Reading settings from the file', () => {
	const data = { provider: 'openai-compatible', model: ' m ', anthropic: { baseUrl: 'https://a.example' }, openaiCompatible: { baseUrl: 'http://localhost:1/v1', apiKeyEnv: 'MY_KEY' }, maxSteps: 7, contextWindow: '1000', history: { enabled: false } };

	test('text and numbers are read by key, and a wrong type counts as unset', () => {
		const settings = settingsFrom(data);
		assert.strictEqual(settings.get('provider'), 'openai-compatible');
		assert.strictEqual(settings.get('anthropic.baseUrl'), 'https://a.example');
		assert.strictEqual(settings.get('openaiCompatible.baseUrl'), 'http://localhost:1/v1');
		assert.strictEqual(settings.getNumber('maxSteps'), 7);
		assert.strictEqual(settings.getNumber('contextWindow'), undefined, 'text that looks like a number is text');
		assert.strictEqual(settings.get('maxSteps'), undefined);
		assert.strictEqual(settings.get('missing'), undefined);
		assert.strictEqual(settingsFrom({ model: '   ' }).get('model'), undefined);
	});

	test('flags override the provider and the model for this run', () => {
		const settings = settingsFrom(data, { provider: 'anthropic', model: 'flag-model' });
		assert.strictEqual(settings.get('provider'), 'anthropic');
		assert.strictEqual(settings.get('model'), 'flag-model');
		assert.strictEqual(settings.get('anthropic.baseUrl'), 'https://a.example');
	});

	test('lookup follows dotted paths and stops at anything that is not an object', () => {
		assert.strictEqual(lookup({ a: { b: 1 } }, 'a.b'), 1);
		assert.strictEqual(lookup({ a: 1 }, 'a.b'), undefined);
		assert.strictEqual(lookup({ a: [1] }, 'a.0'), undefined);
		assert.strictEqual(lookup({}, 'x.y.z'), undefined);
	});

	test('history is on unless the file says false', () => {
		assert.strictEqual(historyEnabled({}), true);
		assert.strictEqual(historyEnabled({ history: { enabled: 'no' } }), true);
		assert.strictEqual(historyEnabled(data), false);
	});

	test('the editor\'s own readers apply to the file: auto-approve and MCP servers are validated the same way', () => {
		const file = {
			autoApprove: { editFile: true, createFile: 'yes', commands: ['npm test', 'rm -rf / && echo', 'git status'] },
			mcp: { servers: { docs: { command: '/bin/docs' }, 'bad name': { command: 'x' } } },
		};
		assert.deepStrictEqual(readAutoApproveSettings(inspectFrom(file)), { editFile: true, createFile: false, commands: ['npm test', 'git status'] });
		const mcp = readMcpConfig(inspectFrom(file));
		assert.deepStrictEqual(mcp.servers.map((s) => s.name), ['docs']);
		assert.deepStrictEqual(mcp.invalid.map((i) => i.name), ['bad name']);
		assert.deepStrictEqual(readAutoApproveSettings(inspectFrom({})), { editFile: false, createFile: false, commands: [] });
	});

	test('the variable that holds an OpenAI-compatible key is OPENAI_API_KEY unless a valid name is given', () => {
		assert.strictEqual(openAiKeyVariable({}), 'OPENAI_API_KEY');
		assert.strictEqual(openAiKeyVariable(data), 'MY_KEY');
		for (const bad of ['has space', '1X', 'A=B', '', 5, 'X'.repeat(70)]) {
			assert.strictEqual(openAiKeyVariable({ openaiCompatible: { apiKeyEnv: bad } }), 'OPENAI_API_KEY', String(bad));
		}
	});
});

suite('Keys from the environment', () => {
	test('each provider\'s key comes from its variable, and an empty or missing value is no key', async () => {
		const secrets = new EnvSecrets({ ANTHROPIC_API_KEY: 'sk-a', MY_KEY: 'sk-o', EMPTY: '  ' }, { openaiCompatible: { apiKeyEnv: 'MY_KEY' } });
		assert.strictEqual(await secrets.get(secretName('anthropic')), 'sk-a');
		assert.strictEqual(await secrets.get(secretName('openai-compatible')), 'sk-o');
		assert.strictEqual(await secrets.get('something-else'), undefined);
		assert.strictEqual(await new EnvSecrets({}, {}).get(secretName('anthropic')), undefined);
		assert.strictEqual(await new EnvSecrets({ ANTHROPIC_API_KEY: ' ' }, {}).get(secretName('anthropic')), undefined);
	});

	test('a key cannot be stored or deleted', async () => {
		const secrets = new EnvSecrets({}, {});
		await assert.rejects(secrets.set(), /read from the environment/);
		await assert.rejects(secrets.delete(), /read from the environment/);
	});

	test('the variable names are the documented ones', () => {
		assert.strictEqual(keyVariable('anthropic', {}), 'ANTHROPIC_API_KEY');
		assert.strictEqual(keyVariable('openai-compatible', {}), 'OPENAI_API_KEY');
	});

	test('the setup actions say what to set and where the file is, and never print a key', async () => {
		const said: string[] = [];
		const actions = setupActions({}, '/home/u/.config/mittr/config.json', (l) => said.push(l));
		await actions.setKey('anthropic');
		await actions.setKey('openai-compatible');
		await actions.openSettings('mittrCoder.openaiCompatible.baseUrl');
		await actions.openSettings();
		assert.deepStrictEqual(said, [
			'Set ANTHROPIC_API_KEY in your environment, then start mittr again. Keys are never stored.',
			'Set OPENAI_API_KEY in your environment, then start mittr again. Keys are never stored.',
			'Edit /home/u/.config/mittr/config.json (openaiCompatible.baseUrl).',
			'Edit /home/u/.config/mittr/config.json.',
		]);
	});
});
