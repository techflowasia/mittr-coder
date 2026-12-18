import * as assert from 'node:assert';
import { test } from 'node:test';
import type { DiagnosticItem, DiagnosticsPort } from '../ports';
import { FakeDiagnostics } from '../testing';
import { DIAGNOSTICS_MAX_ITEMS, DIAGNOSTICS_MAX_MESSAGE, createDiagnosticsTool, formatDiagnostic, selectDiagnostics } from './diagnostics-tool';
import { ToolRegistry, prepareCall } from './tool';

const item = (over: Partial<DiagnosticItem> = {}): DiagnosticItem => ({ path: 'src/app.ts', line: 3, column: 5, severity: 'error', message: "Type 'string' is not assignable to type 'number'.", source: 'ts', code: '2322', ...over });

async function call(port: DiagnosticsPort, input: unknown) {
	const registry = new ToolRegistry([createDiagnosticsTool(port)]);
	const prepared = prepareCall(registry, { id: 'c', name: 'get_diagnostics', input });
	assert.strictEqual(prepared.approval, undefined, 'no question is ever asked');
	const out = await prepared.run({ signal: new AbortController().signal });
	return { prepared, out };
}

test('one file: the problem is listed with its path, position, severity, message, source, and code', async () => {
	const { out, prepared } = await call(new FakeDiagnostics([item()]), { path: 'src/app.ts' });
	assert.strictEqual(prepared.summary, 'Diagnostics for src/app.ts');
	assert.strictEqual(prepared.risk, 'read');
	assert.strictEqual(out.ok, true);
	assert.match(out.text, /^Found 1 problem \(1 error, 0 warnings\) in src\/app\.ts\.$/m);
	assert.match(out.text, /^src\/app\.ts\n {2}3:5 error: Type 'string' is not assignable to type 'number'\. \[ts 2322\]$/m);
});

test('the whole workspace: problems of several files are listed, grouped by file', async () => {
	const items = [item({ path: 'b.ts', line: 1 }), item({ path: 'a.ts', line: 2, severity: 'warning', message: 'unused' }), item({ path: 'b.ts', line: 9, severity: 'warning', message: 'also unused' })];
	const { out, prepared } = await call(new FakeDiagnostics(items), {});
	assert.strictEqual(prepared.summary, 'Diagnostics for the workspace');
	assert.match(out.text, /Found 3 problems \(1 error, 2 warnings\) in the workspace\./);
	assert.ok(out.text.indexOf('b.ts\n') < out.text.indexOf('a.ts\n'), 'the file with the error comes first');
	assert.strictEqual(out.text.match(/^b\.ts$/gm)?.length, 1, 'a file is named once');
});

test('nothing reported says so, for the severity asked, and that it does not prove the code is correct', async () => {
	for (const [severity, words] of [[undefined, 'errors or warnings'], ['error', 'errors'], ['all', 'problems']] as const) {
		const { out } = await call(new FakeDiagnostics([]), severity ? { severity } : {});
		assert.strictEqual(out.ok, true);
		assert.match(out.text, new RegExp(`^No ${words} are reported for the workspace\\.`));
		assert.match(out.text, /does not prove the code is correct/);
	}
});

test('by default errors and warnings are returned and information and hints are not', async () => {
	const items = [item({ message: 'E' }), item({ severity: 'warning', message: 'W', line: 4 }), item({ severity: 'info', message: 'I', line: 5 }), item({ severity: 'hint', message: 'H', line: 6 })];
	const { out } = await call(new FakeDiagnostics(items), {});
	assert.match(out.text, /error: E/);
	assert.match(out.text, /warning: W/);
	assert.doesNotMatch(out.text, /info: I|hint: H/);
});

test('errors only returns only errors, and everything returns all four kinds', async () => {
	const items = [item({ message: 'E' }), item({ severity: 'warning', message: 'W', line: 4 }), item({ severity: 'info', message: 'I', line: 5 }), item({ severity: 'hint', message: 'H', line: 6 })];
	const only = (await call(new FakeDiagnostics(items), { severity: 'error' })).out.text;
	assert.match(only, /error: E/);
	assert.doesNotMatch(only, /warning: W|info: I|hint: H/);
	const all = (await call(new FakeDiagnostics(items), { severity: 'all' })).out.text;
	for (const word of ['error: E', 'warning: W', 'info: I', 'hint: H']) {
		assert.ok(all.includes(word), word);
	}
	assert.match(all, /\(1 error, 1 warning, 2 other\)/);
});

test('a severity that does not exist is rejected with the ones that do', async () => {
	const registry = new ToolRegistry([createDiagnosticsTool(new FakeDiagnostics([]))]);
	for (const severity of ['fatal', 5, true]) {
		const prepared = prepareCall(registry, { id: 'c', name: 'get_diagnostics', input: { severity } });
		const out = await prepared.run({ signal: new AbortController().signal });
		assert.strictEqual(out.ok, false);
		assert.match(out.text, /"severity" must be one of: error, warning, all\./);
	}
});

test('more than 50 problems: 50 are returned, errors first, and the rest are counted with advice to give a path', async () => {
	const items = [...Array.from({ length: 100 }, (_, i) => item({ path: `w${String(i).padStart(3, '0')}.ts`, severity: 'warning', message: `warn ${i}` })), ...Array.from({ length: 20 }, (_, i) => item({ path: `e${i}.ts`, message: `err ${i}` }))];
	const { out } = await call(new FakeDiagnostics(items), {});
	assert.match(out.text, /Found 120 problems \(20 errors, 100 warnings\) in the workspace\. Showing the first 50\./);
	assert.match(out.text, /\[70 more exist\. Give a path to narrow the result\.\]/);
	assert.strictEqual(out.text.match(/ error: /g)?.length, 20, 'every error is in the first 50');
	assert.strictEqual(out.text.match(/ warning: /g)?.length, DIAGNOSTICS_MAX_ITEMS - 20);
});

test('a long message is cut and marked, and line breaks in a message become spaces', async () => {
	const { out } = await call(new FakeDiagnostics([item({ message: `${'m'.repeat(DIAGNOSTICS_MAX_MESSAGE + 50)}` }), item({ line: 9, message: 'first line\n  second line' })]), {});
	assert.ok(out.text.includes(`${'m'.repeat(DIAGNOSTICS_MAX_MESSAGE)}… [cut]`));
	assert.ok(out.text.includes('first line second line'));
});

test('asking for a secret-looking file is refused, and the port is not even asked', async () => {
	const port = new FakeDiagnostics([item({ path: '.env' })]);
	for (const path of ['.env', 'config/.env.production', 'deploy/server.pem']) {
		const { out } = await call(port, { path });
		assert.deepStrictEqual([out.ok, out.code], [false, 'refused'], path);
		assert.strictEqual(out.text, `${path} is excluded because it may contain secrets, so its diagnostics cannot be read.`);
	}
	assert.deepStrictEqual(port.requests, []);
});

test('problems in secret-looking files are left out of the workspace result, even if the port returned them', async () => {
	const { out } = await call(new FakeDiagnostics([item({ path: '.env', message: 'TOKEN=zebra is wrong' }), item({ path: 'src/a.ts', message: 'real problem' }), item({ path: 'k/server.pem', message: 'KEY' })]), {});
	assert.ok(!out.text.includes('zebra') && !out.text.includes('KEY') && !out.text.includes('.env'));
	assert.match(out.text, /real problem/);
	assert.match(out.text, /Found 1 problem/);
});

test('a path outside the workspace, absolute, or not text fails before anything is read', async () => {
	const port = new FakeDiagnostics([item()]);
	const registry = new ToolRegistry([createDiagnosticsTool(port)]);
	for (const path of ['../other/file.ts', '/etc/passwd', 'C:\\x.ts', 5]) {
		const out = await prepareCall(registry, { id: 'c', name: 'get_diagnostics', input: { path } }).run({ signal: new AbortController().signal });
		assert.strictEqual(out.ok, false, String(path));
	}
	assert.deepStrictEqual(port.requests, []);
	const outside = await prepareCall(registry, { id: 'c', name: 'get_diagnostics', input: { path: '../x.ts' } }).run({ signal: new AbortController().signal });
	assert.match(outside.text, /outside the workspace/);
});

test('with a path only that file is returned, even if the port returned more', async () => {
	const port: DiagnosticsPort = { get: async () => [item({ path: 'src/app.ts', message: 'mine' }), item({ path: 'src/other.ts', message: 'not asked for' })] };
	const { out } = await call(port, { path: 'src/app.ts' });
	assert.match(out.text, /mine/);
	assert.doesNotMatch(out.text, /not asked for/);
});

test('an empty path means the whole workspace, and the path given is normalized', async () => {
	const port = new FakeDiagnostics([item()]);
	await call(port, { path: '' });
	await call(port, { path: './src//app.ts' });
	assert.deepStrictEqual(port.requests, [{}, { path: 'src/app.ts' }]);
});

test('a port that fails gives a failed result, not a crash', async () => {
	const { out } = await call(new FakeDiagnostics([], new Error('language service is not ready')), {});
	assert.deepStrictEqual([out.ok, out.text], [false, 'Could not read the diagnostics: language service is not ready']);
});

test('the tool is described as a read tool that does not prove correctness and leaves out secret files', () => {
	const tool = createDiagnosticsTool(new FakeDiagnostics([]));
	assert.deepStrictEqual([tool.name, tool.risk], ['get_diagnostics', 'read']);
	assert.match(tool.description, /instead of guessing/);
	assert.match(tool.description, /does not prove the code is correct/);
	assert.match(tool.description, /may contain secrets are left out/);
});

// selectDiagnostics: the policy shared with the editor quick actions.

test('the line range keeps problems that start, end or span inside it and drops those outside', () => {
	const items = [
		item({ line: 5, message: 'before' }),
		item({ line: 8, endLine: 10, message: 'ends at the first line' }),
		item({ line: 12, message: 'inside' }),
		item({ line: 20, endLine: 25, message: 'starts at the last line' }),
		item({ line: 2, endLine: 40, message: 'spans the range' }),
		item({ line: 21, message: 'after' }),
		item({ line: 9, endLine: 9, message: 'ends before' }),
	];
	const { shown, total } = selectDiagnostics(items, { severity: 'warning', fromLine: 10, toLine: 20 });
	assert.deepStrictEqual(shown.map((i) => i.message).sort(), ['ends at the first line', 'inside', 'spans the range', 'starts at the last line']);
	assert.strictEqual(total, 4);
});

test('without an end line a problem covers only its own line', () => {
	const { shown } = selectDiagnostics([item({ line: 9 }), item({ line: 10, message: 'kept' })], { severity: 'warning', fromLine: 10, toLine: 10 });
	assert.deepStrictEqual(shown.map((i) => i.message), ['kept']);
});

test('problems in secret-looking files are dropped, even with a matching path', () => {
	const { shown, total } = selectDiagnostics([item({ path: '.env' }), item({ path: 'certs/server.key' })], { path: '.env', severity: 'all' });
	assert.deepStrictEqual([shown.length, total], [0, 0]);
});

test('only the path asked for is kept', () => {
	const { shown } = selectDiagnostics([item({ path: 'src/a.ts' }), item({ path: 'src/b.ts' })], { path: 'src/b.ts', severity: 'all' });
	assert.deepStrictEqual(shown.map((i) => i.path), ['src/b.ts']);
});

test('with warning, information and hints are dropped and errors come first', () => {
	const items = [item({ severity: 'hint', line: 1 }), item({ severity: 'warning', line: 2 }), item({ severity: 'info', line: 3 }), item({ severity: 'error', line: 4 })];
	const { shown, errors, warnings, total } = selectDiagnostics(items, { severity: 'warning' });
	assert.deepStrictEqual(shown.map((i) => i.severity), ['error', 'warning']);
	assert.deepStrictEqual([errors, warnings, total], [1, 1, 2]);
});

test('at most the cap is shown, errors first, and the total counts the rest', () => {
	const items = [...Array.from({ length: 70 }, (_, i) => item({ severity: 'warning', line: i + 1 })), ...Array.from({ length: 3 }, (_, i) => item({ severity: 'error', line: 100 + i }))];
	const { shown, total } = selectDiagnostics(items, { severity: 'warning' });
	assert.strictEqual(shown.length, DIAGNOSTICS_MAX_ITEMS);
	assert.strictEqual(total, 73);
	assert.deepStrictEqual(shown.slice(0, 3).map((i) => i.severity), ['error', 'error', 'error']);
	assert.strictEqual(shown[3].severity, 'warning');
});

test('messages are put on one line and cut, without changing the input', () => {
	const long = item({ message: `first\nsecond ${'x'.repeat(DIAGNOSTICS_MAX_MESSAGE)}` });
	const { shown } = selectDiagnostics([long], { severity: 'all' });
	assert.ok(!shown[0].message.includes('\n'));
	assert.ok(shown[0].message.endsWith('… [cut]'));
	assert.strictEqual(shown[0].message.length, DIAGNOSTICS_MAX_MESSAGE + '… [cut]'.length);
	assert.ok(long.message.includes('\n'), 'the caller\'s item is not modified');
});

test('formatDiagnostic writes position, severity, message, source and code', () => {
	assert.strictEqual(formatDiagnostic(item()), "3:5 error: Type 'string' is not assignable to type 'number'. [ts 2322]");
	assert.strictEqual(formatDiagnostic(item({ source: undefined })), "3:5 error: Type 'string' is not assignable to type 'number'. [2322]");
	assert.strictEqual(formatDiagnostic(item({ source: undefined, code: undefined })), "3:5 error: Type 'string' is not assignable to type 'number'.");
});
