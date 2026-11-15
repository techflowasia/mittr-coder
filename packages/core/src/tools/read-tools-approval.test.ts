import * as assert from 'node:assert';
import { test } from 'node:test';
import type { AgentEvent, HistoryMessage } from '@mittr/protocol';
import { runChatTurn } from '../agent';
import type { ApprovalPort } from '../ports';
import { CollectingEventSink, FakeApproval, FakeFileSystem, FakeProvider } from '../testing';
import { createReadTools } from './read-tools';
import { prepareCall, ToolRegistry } from './tool';

const user: HistoryMessage = { id: 'u1', role: 'user', content: 'Hi' };
const files = () =>
	new FakeFileSystem({
		files: { '.env': 'API_TOKEN=hunter2', 'config/.env.production': 'DB=prod', 'deploy/server.pem': 'PEM-BODY', 'src/app.ts': 'export const a = 1;' },
	});

async function readThroughLoop(fs: FakeFileSystem, paths: string[], approval?: ApprovalPort) {
	const provider = new FakeProvider([paths.map((path) => ({ toolCall: { name: 'read_file', input: { path } } })), [{ text: 'done' }]]);
	const events = new CollectingEventSink();
	await runChatTurn({
		provider,
		model: 'm',
		messages: [user],
		events,
		signal: new AbortController().signal,
		tools: new ToolRegistry(createReadTools(fs)),
		...(approval ? { approval } : {}),
	});
	const results = events.events.filter((e): e is Extract<AgentEvent, { type: 'tool_result' }> => e.type === 'tool_result').map((e) => e.result);
	return { results, provider, events };
}

const reads = (fs: FakeFileSystem) => fs.calls.filter((c) => c.method === 'read').map((c) => c.path);

test('only a secret-looking name makes read_file ask, and it names the file as the host will show it', () => {
	const registry = new ToolRegistry(createReadTools(files()));
	const need = (path: string) => prepareCall(registry, { id: 'c', name: 'read_file', input: { path } }).approval;
	assert.deepStrictEqual(need('.env'), {
		kind: 'secret_read',
		summary: 'Read .env',
		path: '.env',
		refusal: '.env is excluded because it may contain secrets, so it cannot be read.',
	});
	assert.strictEqual(need('./config/.env.production')?.path, 'config/.env.production', 'the path is the normalized one');
	assert.strictEqual(need('deploy\\server.pem')?.path, 'deploy/server.pem');
	assert.strictEqual(need('src/app.ts'), undefined);
	assert.strictEqual(need('src/env.ts'), undefined);
	assert.strictEqual(prepareCall(registry, { id: 'c', name: 'list_files', input: {} }).approval, undefined);
	assert.strictEqual(prepareCall(registry, { id: 'c', name: 'search_files', input: { query: 'x' } }).approval, undefined);
});

test('the user approves: the call returns the file text', async () => {
	const fs = files();
	const { results, provider } = await readThroughLoop(fs, ['.env'], new FakeApproval(['approve']));
	assert.deepStrictEqual(results.map((r) => r.ok), [true]);
	const tool = provider.requests[1].messages.find((m) => m.role === 'tool');
	assert.ok(tool && tool.role === 'tool' && tool.content.includes('API_TOKEN=hunter2'));
	assert.deepStrictEqual(reads(fs), ['.env']);
});

test('the user rejects: the assistant is told, and the file is not read', async () => {
	for (const path of ['.env', 'config/.env.production', 'deploy/server.pem']) {
		const fs = files();
		const { results, provider } = await readThroughLoop(fs, [path], new FakeApproval(['reject']));
		assert.deepStrictEqual(results.map((r) => [r.ok, r.code]), [[false, 'declined']], path);
		assert.match(results[0].output, new RegExp(`did not allow.*${path.replace(/[.]/g, '\\.')}`));
		assert.deepStrictEqual(reads(fs), [], `${path} must not be touched`);
		assert.ok(!JSON.stringify(provider.requests[1].messages).includes('hunter2'));
	}
});

test('the file is not touched until the user has answered', async () => {
	const fs = files();
	let release!: () => void;
	const gate = new Promise<void>((resolve) => (release = resolve));
	const running = readThroughLoop(fs, ['.env'], new FakeApproval([{ decision: 'approve', after: gate }]));
	await new Promise((resolve) => setTimeout(resolve, 20));
	assert.deepStrictEqual(reads(fs), [], 'nothing read while the question is open');
	release();
	await running;
	assert.deepStrictEqual(reads(fs), ['.env']);
});

test('with no way to ask, the file is refused with the excluded-because-secrets text and never read', async () => {
	const fs = files();
	const { results } = await readThroughLoop(fs, ['.env']);
	assert.deepStrictEqual(results.map((r) => [r.ok, r.code, r.output]), [
		[false, 'refused', '.env is excluded because it may contain secrets, so it cannot be read.'],
	]);
	assert.deepStrictEqual(reads(fs), []);
});

test('another secret file needs its own approval, and a plain file needs none', async () => {
	const fs = files();
	const approval = new FakeApproval(['approve', 'reject']);
	const { results } = await readThroughLoop(fs, ['.env', 'src/app.ts', 'deploy/server.pem'], approval);
	assert.deepStrictEqual(approval.requests.map((r) => r.path), ['.env', 'deploy/server.pem']);
	assert.deepStrictEqual(results.map((r) => r.code ?? (r.ok ? 'ok' : 'failed')), ['ok', 'ok', 'declined']);
	assert.deepStrictEqual(reads(fs), ['.env', 'src/app.ts']);
});

test('a caller that skips the loop cannot read a secret-looking file by accident: without approval the tool refuses', async () => {
	const fs = files();
	const prepared = prepareCall(new ToolRegistry(createReadTools(fs)), { id: 'c', name: 'read_file', input: { path: '.env' } });
	const direct = await prepared.run({ signal: new AbortController().signal });
	assert.deepStrictEqual([direct.ok, direct.code], [false, 'refused']);
	assert.deepStrictEqual(reads(fs), []);
	const approved = await prepared.run({ signal: new AbortController().signal, approved: true });
	assert.strictEqual(approved.ok, true);
});

test('listing and searching still never reveal what is inside a secret-looking file, even if the user would approve a read', async () => {
	const fs = files();
	const registry = new ToolRegistry(createReadTools(fs));
	const search = await prepareCall(registry, { id: 'c', name: 'search_files', input: { query: 'hunter2' } }).run({ signal: new AbortController().signal });
	assert.strictEqual(search.text, 'No matches found for "hunter2".');
	const listing = await prepareCall(registry, { id: 'c', name: 'list_files', input: {} }).run({ signal: new AbortController().signal });
	assert.ok(listing.text.includes('.env'), 'the name is listed');
	assert.ok(!listing.text.includes('hunter2'));
});
