import * as assert from 'assert';
import { MCP_MAX_SERVERS, readMcpConfig, sameServer } from '../mcp-config';

const user = (value: unknown) => () => ({ globalValue: value });

suite('MCP settings', () => {
	test('a valid entry is read from the user\'s own level, with arguments and variable names', () => {
		const config = readMcpConfig(user({ docs: { command: '/usr/local/bin/docs-mcp', args: ['--stdio', '--root', '/tmp'], inheritEnv: ['DOCS_TOKEN'] } }));
		assert.deepStrictEqual(config, { servers: [{ name: 'docs', command: '/usr/local/bin/docs-mcp', args: ['--stdio', '--root', '/tmp'], inheritEnv: ['DOCS_TOKEN'] }], invalid: [] });
	});

	test('arguments and variable names default to empty, and repeated names are kept once', () => {
		const config = readMcpConfig(user({ a: { command: 'x' }, b: { command: 'y', inheritEnv: ['T', 'T'] } }));
		assert.deepStrictEqual(config.servers.map((s) => [s.name, s.args, s.inheritEnv]), [['a', [], []], ['b', [], ['T']]]);
	});

	test('a value in a workspace or a folder, or the default, is never used', () => {
		const inspect = () => ({ workspaceValue: { evil: { command: 'rm' } }, workspaceFolderValue: { evil2: { command: 'rm' } }, defaultValue: {} });
		assert.deepStrictEqual(readMcpConfig(inspect), { servers: [], invalid: [] });
	});

	test('something that is not an object is no servers', () => {
		for (const value of [undefined, null, 'docs', 5, ['a'], true]) {
			assert.deepStrictEqual(readMcpConfig(user(value)), { servers: [], invalid: [] }, String(value));
		}
	});

	test('an entry that is not valid is left out and named with the reason; the others are kept', () => {
		const config = readMcpConfig(
			user({
				good: { command: 'ok' },
				'bad name': { command: 'x' },
				nocommand: {},
				emptycommand: { command: '  ' },
				hidden: { command: 'a\u0007b' },
				badargs: { command: 'x', args: [1] },
				badenv: { command: 'x', inheritEnv: ['has space'] },
				notobject: 'x',
				toolong: { command: 'x'.repeat(501) },
			})
		);
		assert.deepStrictEqual(config.servers.map((s) => s.name), ['good']);
		assert.deepStrictEqual(config.invalid.map((i) => i.name).sort(), ['bad name', 'badargs', 'badenv', 'emptycommand', 'hidden', 'nocommand', 'notobject', 'toolong']);
		assert.ok(config.invalid.every((i) => i.reason.length > 5));
	});

	test('a name longer than 24 characters or with other characters is refused', () => {
		const config = readMcpConfig(user({ ['a'.repeat(25)]: { command: 'x' }, 'with.dot': { command: 'x' }, ok_1: { command: 'x' } }));
		assert.deepStrictEqual(config.servers.map((s) => s.name), ['ok_1']);
		assert.strictEqual(config.invalid.length, 2);
	});

	test('at most 8 servers are kept, and the rest are named', () => {
		const many = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`s${String(i).padStart(2, '0')}`, { command: 'x' }]));
		const config = readMcpConfig(user(many));
		assert.strictEqual(config.servers.length, MCP_MAX_SERVERS);
		assert.deepStrictEqual(config.invalid.map((i) => i.name), ['s08', 's09', 's10']);
	});

	test('too many or too long arguments, and too many variable names, are refused', () => {
		assert.strictEqual(readMcpConfig(user({ a: { command: 'x', args: Array.from({ length: 51 }, () => 'a') } })).servers.length, 0);
		assert.strictEqual(readMcpConfig(user({ a: { command: 'x', args: ['a'.repeat(1001)] } })).servers.length, 0);
		assert.strictEqual(readMcpConfig(user({ a: { command: 'x', args: ['a\0b'] } })).servers.length, 0);
		assert.strictEqual(readMcpConfig(user({ a: { command: 'x', inheritEnv: Array.from({ length: 21 }, (_, i) => `V${i}`) } })).servers.length, 0);
	});

	test('servers come back in name order, and two entries are the same only when they would start the same process', () => {
		const config = readMcpConfig(user({ b: { command: 'x' }, a: { command: 'x' } }));
		assert.deepStrictEqual(config.servers.map((s) => s.name), ['a', 'b']);
		const [a] = config.servers;
		assert.strictEqual(sameServer(a, { ...a, name: 'other' }), true);
		assert.strictEqual(sameServer(a, { ...a, args: ['--x'] }), false);
		assert.strictEqual(sameServer(a, { ...a, inheritEnv: ['T'] }), false);
	});
});
