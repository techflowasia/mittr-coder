import * as assert from 'node:assert';
import { test } from 'node:test';
import type { AgentEvent, HistoryMessage } from '@mittr/protocol';
import { runChatTurn } from '../agent';
import { CollectingEventSink, FakeApproval, FakeFileSystem, FakeProvider, toolHistoryProblem } from '../testing';
import { createEditTools, EDIT_FILE_MAX_BYTES, WRITE_FILE_MAX_CHARS } from './edit-tools';
import { ToolRegistry } from './tool';

const user: HistoryMessage = { id: 'u1', role: 'user', content: 'Hi' };

/** Runs one call of one tool through the real loop and returns what the user was asked and what the assistant was told. */
async function call(fs: FakeFileSystem, name: 'edit_file' | 'write_file', input: unknown, answers: Array<'approve' | 'reject'> | null) {
	const approval = answers ? new FakeApproval(answers) : undefined;
	const events = new CollectingEventSink();
	const provider = new FakeProvider([[{ toolCall: { name, input } }], [{ text: 'ok' }]]);
	const result = await runChatTurn({
		provider,
		model: 'm',
		messages: [user],
		events,
		signal: new AbortController().signal,
		tools: new ToolRegistry(createEditTools(fs)),
		...(approval ? { approval } : {}),
	});
	assert.strictEqual(toolHistoryProblem([user, ...result.newMessages]), undefined);
	const results = events.events.filter((e): e is Extract<AgentEvent, { type: 'tool_result' }> => e.type === 'tool_result').map((e) => e.result);
	return { requests: approval?.requests ?? [], told: results[0], summary: events.events.find((e) => e.type === 'tool_call') };
}

const writes = (fs: FakeFileSystem) => fs.calls.filter((c) => c.method === 'write');

/* --- edit_file --------------------------------------------------------------------------------- */

test('an edit with one exact match is applied after approval and the assistant is told the counts', async () => {
	const fs = new FakeFileSystem({ files: { 'src/app.ts': 'line1\nconst a = 1;\nline3\n' } });
	const { requests, told } = await call(fs, 'edit_file', { path: 'src/app.ts', search: 'const a = 1;', replace: 'const a = 2;' }, ['approve']);
	assert.strictEqual(fs.text('src/app.ts'), 'line1\nconst a = 2;\nline3\n');
	assert.deepStrictEqual([told.ok, told.output], [true, 'Edited src/app.ts: 1 line added, 1 removed.']);
	assert.strictEqual(requests.length, 1);
	assert.deepStrictEqual([requests[0].kind, requests[0].change, requests[0].risk, requests[0].path, requests[0].summary], ['edit_file', 'edit', 'write', 'src/app.ts', 'Edit src/app.ts']);
});

test('the request shows the exact change worked out from the real file', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'one\ntwo\nthree\nfour\nfive' } });
	const { requests } = await call(fs, 'edit_file', { path: 'a.ts', search: 'three', replace: 'THREE\nextra' }, ['reject']);
	assert.deepStrictEqual(requests[0].diff?.lines.map((l) => `${l.kind}:${l.text}`), ['context:one', 'context:two', 'remove:three', 'add:THREE', 'add:extra', 'context:four', 'context:five']);
	assert.deepStrictEqual([requests[0].diff?.added, requests[0].diff?.removed], [2, 1]);
});

test('nothing is written before the user answers, and a rejected edit leaves the file as it was', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'x = 1' } });
	const { told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'x = 1', replace: 'x = 2' }, ['reject']);
	assert.strictEqual(fs.text('a.ts'), 'x = 1');
	assert.deepStrictEqual(writes(fs), []);
	assert.deepStrictEqual([told.ok, told.code, told.output], [false, 'declined', 'The user did not allow this: Edit a.ts.']);
});

test('with no way to ask, the edit is refused, the file is not even read, and nothing is written', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'x = 1' } });
	const { told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'x = 1', replace: 'x = 2' }, null);
	assert.deepStrictEqual([told.ok, told.code], [false, 'refused']);
	assert.deepStrictEqual(fs.calls, []);
	assert.strictEqual(fs.text('a.ts'), 'x = 1');
});

test('each edit is its own request, even for the same file', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'a b' } });
	await call(fs, 'edit_file', { path: 'a.ts', search: 'a', replace: 'x' }, ['approve']);
	const second = await call(fs, 'edit_file', { path: 'a.ts', search: 'b', replace: 'y' }, ['approve']);
	assert.strictEqual(second.requests.length, 1);
	assert.strictEqual(fs.text('a.ts'), 'x y');
});

test('text that is not found fails with advice and the user is not asked', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'one' } });
	const { requests, told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'two', replace: 'x' }, []);
	assert.deepStrictEqual(requests, []);
	assert.strictEqual(told.ok, false);
	assert.match(told.output, /was not found in a\.ts\. Read the file again/);
	assert.deepStrictEqual(writes(fs), []);
});

test('text that matches more than once fails, says how many times, changes nothing, and asks nothing', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'x x x' } });
	const { requests, told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'x', replace: 'y' }, []);
	assert.deepStrictEqual(requests, []);
	assert.match(told.output, /appears 3 times/);
	assert.strictEqual(fs.text('a.ts'), 'x x x');
});

test('a file with Windows line endings and a search with plain newlines fails and names the cause', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'a\r\nb\r\nc' } });
	const { told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'a\nb', replace: 'x' }, []);
	assert.match(told.output, /Windows line endings/);
	const fine = await call(fs, 'edit_file', { path: 'a.ts', search: 'a\r\nb', replace: 'x' }, ['approve']);
	assert.strictEqual(fine.told.ok, true);
	assert.strictEqual(fs.text('a.ts'), 'x\r\nc');
});

test('a replacement with dollar signs is inserted as it is', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'price' } });
	await call(fs, 'edit_file', { path: 'a.ts', search: 'price', replace: "$& $1 $$ $'" }, ['approve']);
	assert.strictEqual(fs.text('a.ts'), "$& $1 $$ $'");
});

test('an edit whose replacement equals the text, or whose search is empty, is invalid input and asks nothing', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'one' } });
	const same = await call(fs, 'edit_file', { path: 'a.ts', search: 'one', replace: 'one' }, []);
	assert.match(same.told.output, /nothing would change/);
	const empty = await call(fs, 'edit_file', { path: 'a.ts', search: '', replace: 'x' }, []);
	assert.match(empty.told.output, /must not be empty/);
	const missing = await call(fs, 'edit_file', { path: 'a.ts', search: 'one' }, []);
	assert.match(missing.told.output, /"replace" is required/);
	assert.deepStrictEqual(fs.calls, []);
});

test('editing a file that does not exist points to write_file', async () => {
	const fs = new FakeFileSystem({ files: {} });
	const { requests, told } = await call(fs, 'edit_file', { path: 'nope.ts', search: 'a', replace: 'b' }, []);
	assert.deepStrictEqual(requests, []);
	assert.match(told.output, /Not found: nope\.ts\. Use write_file/);
});

test('a binary file and a file too large to edit fail and change nothing', async () => {
	const fs = new FakeFileSystem({ files: { 'img.png': 'PNG', 'big.txt': 'x'.repeat(EDIT_FILE_MAX_BYTES + 5) }, binary: ['img.png'] });
	const binary = await call(fs, 'edit_file', { path: 'img.png', search: 'P', replace: 'Q' }, []);
	assert.match(binary.told.output, /binary/);
	const big = await call(fs, 'edit_file', { path: 'big.txt', search: 'x', replace: 'y' }, []);
	assert.match(big.told.output, /too large/);
	assert.deepStrictEqual(writes(fs), []);
});

test('a path outside the workspace, absolute, or a folder fails without reading or writing anything', async () => {
	const fs = new FakeFileSystem({ files: { 'dir/a.ts': 'a' } });
	for (const path of ['../other/file.ts', '/etc/passwd', 'C:\\x.ts']) {
		const { told, requests } = await call(fs, 'edit_file', { path, search: 'a', replace: 'b' }, []);
		assert.strictEqual(told.ok, false, path);
		assert.deepStrictEqual(requests, []);
	}
	const folder = await call(fs, 'edit_file', { path: 'dir', search: 'a', replace: 'b' }, []);
	assert.match(folder.told.output, /folder/);
	assert.deepStrictEqual(writes(fs), []);
});

test('a file that changes while the user decides is not written, and the assistant is told to read it again', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'x = 1' } });
	fs.beforeWrite = () => fs.set('a.ts', 'x = 1 // edited by the user');
	const { told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'x = 1', replace: 'x = 2' }, ['approve']);
	assert.strictEqual(fs.text('a.ts'), 'x = 1 // edited by the user');
	assert.deepStrictEqual([told.ok, told.code], [false, undefined]);
	assert.match(told.output, /changed after the change was shown.*Read the file again/);
});

test('the result for the assistant carries counts and never the file text', async () => {
	const fs = new FakeFileSystem({ files: { 'a.ts': 'SECRET-LOOKING-BODY\nmore' } });
	const { told } = await call(fs, 'edit_file', { path: 'a.ts', search: 'more', replace: 'less' }, ['approve']);
	assert.doesNotMatch(told.output, /SECRET-LOOKING-BODY/);
});

test('secret-looking files cannot be edited, the user is not asked, and the file is never touched', async () => {
	const fs = new FakeFileSystem({ files: { '.env': 'TOKEN=1', 'deploy/server.pem': 'KEY', 'config/.env.production': 'A=1' } });
	for (const path of ['.env', 'deploy/server.pem', 'config/.env.production']) {
		const { told, requests } = await call(fs, 'edit_file', { path, search: 'A', replace: 'B' }, ['approve']);
		assert.deepStrictEqual([told.ok, told.code], [false, 'refused'], path);
		assert.strictEqual(told.output, `${path} is excluded because it may contain secrets, so it cannot be changed.`);
		assert.deepStrictEqual(requests, []);
	}
	assert.deepStrictEqual(fs.calls, []);
});

/* --- write_file -------------------------------------------------------------------------------- */

test('a new file is created after approval, the request shows it as a new file, and the assistant is told the line count', async () => {
	const fs = new FakeFileSystem({ files: { 'src/app.ts': 'a' } });
	const { requests, told } = await call(fs, 'write_file', { path: 'src/util/math.ts', content: 'export const a = 1;\nexport const b = 2;' }, ['approve']);
	assert.strictEqual(fs.text('src/util/math.ts'), 'export const a = 1;\nexport const b = 2;');
	assert.deepStrictEqual([told.ok, told.output], [true, 'Created src/util/math.ts (2 lines).']);
	assert.deepStrictEqual([requests[0].kind, requests[0].change, requests[0].path], ['create_file', 'create', 'src/util/math.ts']);
	assert.deepStrictEqual(requests[0].diff?.lines.map((l) => l.kind), ['add', 'add']);
});

test('a rejected new file is not created, and with no way to ask nothing is read or written', async () => {
	const fs = new FakeFileSystem({ files: {} });
	await call(fs, 'write_file', { path: 'n.md', content: 'hi' }, ['reject']);
	assert.strictEqual(fs.text('n.md'), undefined);
	const none = await call(fs, 'write_file', { path: 'n.md', content: 'hi' }, null);
	assert.deepStrictEqual([none.told.ok, none.told.code], [false, 'refused']);
	assert.deepStrictEqual(writes(fs), []);
});

test('write_file never replaces an existing file, and the user is not asked', async () => {
	const fs = new FakeFileSystem({ files: { 'src/app.ts': 'keep me' } });
	const { requests, told } = await call(fs, 'write_file', { path: 'src/app.ts', content: 'x' }, []);
	assert.deepStrictEqual(requests, []);
	assert.match(told.output, /already exists\. Use edit_file/);
	assert.strictEqual(fs.text('src/app.ts'), 'keep me');
	const folder = await call(fs, 'write_file', { path: 'src', content: 'x' }, []);
	assert.match(folder.told.output, /is a folder/);
});

test('text over the limit is invalid input and no file is created', async () => {
	const fs = new FakeFileSystem({ files: {} });
	const { told, requests } = await call(fs, 'write_file', { path: 'big.txt', content: 'x'.repeat(WRITE_FILE_MAX_CHARS + 1) }, []);
	assert.match(told.output, /longer than 100000 characters/);
	assert.deepStrictEqual(requests, []);
	assert.deepStrictEqual(fs.calls, []);
	const exact = await call(fs, 'write_file', { path: 'ok.txt', content: 'x'.repeat(WRITE_FILE_MAX_CHARS) }, ['approve']);
	assert.strictEqual(exact.told.ok, true);
});

test('a long new file is shown cut with the count of what is left out', async () => {
	const fs = new FakeFileSystem({ files: {} });
	const content = Array.from({ length: 300 }, (_, i) => `line ${i}`).join('\n');
	const { requests } = await call(fs, 'write_file', { path: 'long.txt', content }, ['reject']);
	assert.strictEqual(requests[0].diff?.lines.length, 200);
	assert.deepStrictEqual([requests[0].diff?.added, requests[0].diff?.omitted], [300, 100]);
});

test('a file that appears while the user decides is not overwritten', async () => {
	const fs = new FakeFileSystem({ files: {} });
	fs.beforeWrite = () => fs.set('notes.md', 'someone else wrote this');
	const { told } = await call(fs, 'write_file', { path: 'notes.md', content: 'mine' }, ['approve']);
	assert.strictEqual(fs.text('notes.md'), 'someone else wrote this');
	assert.strictEqual(told.ok, false);
	assert.match(told.output, /now exists/);
});

test('paths outside the workspace are not created', async () => {
	const fs = new FakeFileSystem({ files: {} });
	for (const path of ['../x.ts', '/tmp/x.ts']) {
		const { told } = await call(fs, 'write_file', { path, content: 'x' }, ['approve']);
		assert.strictEqual(told.ok, false, path);
	}
	assert.deepStrictEqual(writes(fs), []);
});

test('secret-looking names cannot be created and the user is not asked', async () => {
	const fs = new FakeFileSystem({ files: {} });
	for (const path of ['.env', 'config/.env.production', 'deploy/server.pem']) {
		const { told, requests } = await call(fs, 'write_file', { path, content: 'X=1' }, ['approve']);
		assert.deepStrictEqual([told.ok, told.code], [false, 'refused'], path);
		assert.strictEqual(told.output, `${path} is excluded because it may contain secrets, so it cannot be created.`);
		assert.deepStrictEqual(requests, []);
	}
	assert.deepStrictEqual(fs.calls, []);
});

test('both tools are risk write and their cards read Edit and Create', async () => {
	const tools = createEditTools(new FakeFileSystem({ files: {} }));
	assert.deepStrictEqual(tools.map((t) => [t.name, t.risk]), [['edit_file', 'write'], ['write_file', 'write']]);
	const fs = new FakeFileSystem({ files: { 'a.ts': 'a' } });
	assert.strictEqual((await call(fs, 'edit_file', { path: 'a.ts', search: 'a', replace: 'b' }, ['reject'])).requests[0].summary, 'Edit a.ts');
	assert.strictEqual((await call(fs, 'write_file', { path: 'b.ts', content: 'b' }, ['reject'])).requests[0].summary, 'Create b.ts');
});
