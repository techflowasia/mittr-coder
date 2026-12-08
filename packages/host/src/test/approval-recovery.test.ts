import * as assert from 'assert';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { createEditTools, EDIT_FILE_MAX_BYTES, prepareCall, ToolRegistry, WRITE_FILE_MAX_CHARS } from '@mittr/core';
import { FakeFileSystem, FakeProvider } from '@mittr/core/testing';
import { ChatController } from '../controller';
import { captureRecovery, parseRecovery, RECOVERY_MAX_CHARS, reviewRecovery, type RecoveryEntry, type RecoveryRecord, type ApprovalRecoveryStore } from '../approval-recovery';
import { NodeApprovalRecoveryStore } from '../node/node-approval-recovery';
import { ConversationStore } from '../history-store';
import { KeyStore } from '../keys';
import { FakeEditor, FakePanel, FakeSecrets, FakeSetup, FakeSettings, MemoryFiles } from './fakes';

class Store implements ApprovalRecoveryStore {
	entries: RecoveryEntry[] = [];
	failSave = false;
	failConsume = false;
	loads = 0;
	saves = 0;
	consumes = 0;
	async load() { this.loads++; return structuredClone(this.entries); }
	async save(record: RecoveryRecord) {
		this.saves++;
		if (this.failSave) { throw new Error('disk full'); }
		const id = `entry-${this.entries.length}`;
		this.entries.push({ id, record: structuredClone(record) });
		return id;
	}
	async consume(entry: RecoveryEntry) {
		this.consumes++;
		if (this.failConsume) { throw new Error('disk unavailable'); }
		const i = this.entries.findIndex((e) => e.id === entry.id && JSON.stringify(e.record) === JSON.stringify(entry.record));
		if (i < 0) { return false; }
		this.entries.splice(i, 1);
		return true;
	}
}
let identity = 0;
function rig(store = new Store(), files = new FakeFileSystem({ files: {} }), enabled = { value: true }, auto = false, trusted = { value: true }) {
	const panel = new FakePanel();
	const provider = new FakeProvider([[{ toolCall: { name: 'write_file', input: { path: 'proposal.txt', content: 'hello' } } }], [{ text: 'done' }]]);
	const controller = new ChatController({
		panel, keys: new KeyStore(new FakeSecrets()), settings: new FakeSettings({ provider: 'anthropic', model: 'm' }),
		editor: new FakeEditor(), setup: new FakeSetup(), newId: () => `fresh-${++identity}`,
		tools: new ToolRegistry(), changeTools: createEditTools(files),
		autoApprove: { trusted: () => trusted.value, settings: () => ({ editFile: auto, createFile: auto, commands: [] }) },
		history: { store: new ConversationStore(new MemoryFiles()), enabled: () => enabled.value, trusted: () => trusted.value },
		approvalRecovery: { store, files, workspace: () => '/test' },
		resolveProvider: async () => ({ ok: true, provider, apiKey: 'test' }),
	});
	return { controller, panel, provider, store, files, enabled, trusted };
}
async function until(read: () => boolean) {
	for (let n = 0; n < 300; n++) {
		if (read()) { return; }
		await new Promise((r) => setTimeout(r, 2));
	}
	throw new Error('checkpoint timed out');
}
async function pending() {
	const r = rig();
	const turn = r.controller.handle({ type: 'send', text: 'create' });
	await until(() => r.panel.states().some((s) => !!s.pending));
	return { ...r, turn };
}

suite('approval recovery lifecycle', () => {
	test('live auto-approve stays unchanged but recovery bypasses it', async () => {
		const live = rig(undefined, undefined, undefined, true);
		await live.controller.handle({ type: 'send', text: 'create' });
		assert.strictEqual(live.store.entries.length, 0);
		assert.strictEqual((await live.files.read('proposal.txt', { maxBytes: 100 })).text, 'hello');
		live.controller.dispose();
		const r = await pending(); r.controller.dispose(); await r.turn;
		const restored = rig(r.store, r.files, undefined, true);
		await restored.controller.handle({ type: 'ready' });
		assert.ok(restored.panel.last().pending);
		await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		restored.controller.dispose();
	});
	test('durable before display; disposal and repeated controller replacement preserve fresh unanswered requests without model traffic', async () => {
		const r = await pending();
		assert.strictEqual(r.store.entries.length, 1);
		const old = r.panel.last().pending!.id;
		r.controller.dispose(); await r.turn;
		const next = rig(r.store, r.files);
		await next.controller.handle({ type: 'ready' });
		assert.ok(next.panel.last().pending);
		assert.notStrictEqual(next.panel.last().pending!.id, old);
		assert.strictEqual(next.panel.last().running, true);
		assert.strictEqual(next.provider.requests.length, 0);
		await next.controller.handle({ type: 'approval_response', id: old, decision: 'approve' });
		assert.ok(next.panel.last().pending);
		next.controller.dispose();
		const third = rig(r.store, r.files);
		await third.controller.handle({ type: 'ready' });
		assert.ok(third.panel.last().pending);
		await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		third.controller.dispose();
	});
	test('fresh explicit approval executes once and does not resume provider', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		const next = rig(r.store, r.files); await next.controller.handle({ type: 'ready' });
		const id = next.panel.last().pending!.id;
		await next.controller.handle({ type: 'approval_response', id, decision: 'approve' });
		await until(() => !next.panel.last().running);
		assert.strictEqual((await r.files.read('proposal.txt', { maxBytes: 100 })).text, 'hello');
		assert.strictEqual(r.store.entries.length, 0);
		await next.controller.handle({ type: 'approval_response', id, decision: 'approve' });
		assert.strictEqual(next.provider.requests.length, 0);
		next.controller.dispose();
	});
	for (const action of ['reject', 'stop', 'new_chat'] as const) {
		test(`${action} consumes recovered proposal without execution`, async () => {
			const r = await pending(); r.controller.dispose(); await r.turn;
			const next = rig(r.store, r.files); await next.controller.handle({ type: 'ready' });
			await next.controller.handle(action === 'reject' ? { type: 'approval_response', id: next.panel.last().pending!.id, decision: 'reject' } : { type: action });
			await until(() => r.store.entries.length === 0 && !next.panel.last().running);
			await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
			next.controller.dispose();
		});
	}
	test('a new existing file makes recovery stale without overwrite', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		await r.files.write('proposal.txt', 'other', null);
		const next = rig(r.store, r.files); await next.controller.handle({ type: 'ready' });
		assert.strictEqual(next.panel.last().pending, undefined);
		assert.strictEqual((await r.files.read('proposal.txt', { maxBytes: 100 })).text, 'other');
		next.controller.dispose();
	});
	test('post-review drift is rejected by checked write', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		const next = rig(r.store, r.files); await next.controller.handle({ type: 'ready' });
		await r.files.write('proposal.txt', 'other', null);
		await next.controller.handle({ type: 'approval_response', id: next.panel.last().pending!.id, decision: 'approve' });
		await until(() => !next.panel.last().running);
		assert.strictEqual((await r.files.read('proposal.txt', { maxBytes: 100 })).text, 'other');
		next.controller.dispose();
	});
	test('failed persistence refuses the live call without exposing approval or executing', async () => {
		const r = rig(); r.store.failSave = true;
		await r.controller.handle({ type: 'send', text: 'create' });
		assert.ok(r.panel.states().every((s) => !s.pending));
		await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		r.controller.dispose();
	});
	test('failed consumption refuses recovered execution', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		const next = rig(r.store, r.files); await next.controller.handle({ type: 'ready' });
		r.store.failConsume = true;
		await next.controller.handle({ type: 'approval_response', id: next.panel.last().pending!.id, decision: 'approve' });
		await until(() => !next.panel.last().running);
		await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		next.controller.dispose();
	});
	test('two restored controllers cannot both consume the same proposal', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		const a = rig(r.store, r.files), b = rig(r.store, r.files);
		await Promise.all([a.controller.handle({ type: 'ready' }), b.controller.handle({ type: 'ready' })]);
		await Promise.all([a, b].map((x) => x.controller.handle({ type: 'approval_response', id: x.panel.last().pending!.id, decision: 'approve' })));
		await until(() => !a.panel.last().running && !b.panel.last().running);
		assert.strictEqual((await r.files.read('proposal.txt', { maxBytes: 100 })).text, 'hello');
		a.controller.dispose(); b.controller.dispose();
	});
	for (const gate of ['history disabled', 'untrusted workspace'] as const) {
		test(`${gate} skips journal access at startup and preserves an existing proposal`, async () => {
			const r = await pending(); r.controller.dispose(); await r.turn;
			const entries = structuredClone(r.store.entries);
			const accesses = [r.store.loads, r.store.saves, r.store.consumes];
			const next = rig(r.store, r.files, { value: gate !== 'history disabled' }, false, { value: gate !== 'untrusted workspace' });
			try {
				await next.controller.handle({ type: 'ready' });
				assert.strictEqual(next.panel.last().pending, undefined);
				assert.deepStrictEqual([r.store.loads, r.store.saves, r.store.consumes], accesses);
				assert.deepStrictEqual(r.store.entries, entries);
				assert.strictEqual(next.provider.requests.length, 0);
				await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
			} finally { next.controller.dispose(); }
		});
		test(`${gate} keeps live approval manual without journal access`, async () => {
			// Even configured auto-approve must not bypass consent in an untrusted workspace.
			const r = rig(undefined, undefined, { value: gate !== 'history disabled' }, gate === 'untrusted workspace', { value: gate !== 'untrusted workspace' });
			const turn = r.controller.handle({ type: 'send', text: 'create' });
			try {
				await until(() => r.panel.states().some((s) => !!s.pending));
				assert.deepStrictEqual([r.store.loads, r.store.saves, r.store.consumes], [0, 0, 0]);
				await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
				await r.controller.handle({ type: 'approval_response', id: r.panel.last().pending!.id, decision: 'reject' });
				await turn;
				assert.deepStrictEqual([r.store.loads, r.store.saves, r.store.consumes], [0, 0, 0]);
				assert.deepStrictEqual(r.store.entries, []);
				await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
			} finally { r.controller.dispose(); await turn; }
		});
	}
	test('disabling history while recovered approval waits prevents an approved write', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		const next = rig(r.store, r.files); await next.controller.handle({ type: 'ready' });
		next.enabled.value = false;
		await next.controller.handle({ type: 'approval_response', id: next.panel.last().pending!.id, decision: 'approve' });
		await until(() => !next.panel.last().running);
		await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		next.controller.dispose();
	});
	test('losing workspace trust after restored review consumes approval without writing or provider traffic', async () => {
		const r = await pending(); r.controller.dispose(); await r.turn;
		const next = rig(r.store, r.files, undefined, true);
		try {
			await next.controller.handle({ type: 'ready' });
			assert.ok(next.panel.last().pending);
			assert.strictEqual(next.enabled.value, true);
			next.trusted.value = false;
			await next.controller.handle({ type: 'approval_response', id: next.panel.last().pending!.id, decision: 'approve' });
			await until(() => !next.panel.last().running);
			assert.strictEqual(r.store.entries.length, 0);
			assert.strictEqual(next.panel.last().pending, undefined);
			assert.strictEqual(next.provider.requests.length, 0);
			await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		} finally { next.controller.dispose(); }
		const restarted = rig(r.store, r.files);
		try {
			await restarted.controller.handle({ type: 'ready' });
			assert.strictEqual(restarted.panel.last().pending, undefined);
			assert.strictEqual(restarted.provider.requests.length, 0);
			await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
		} finally { restarted.controller.dispose(); }
	});
	test('live Stop and New chat consume their journal, while shutdown does not', async () => {
		for (const action of ['stop', 'new_chat'] as const) {
			const r = await pending();
			await r.controller.handle({ type: action }); await r.turn;
			assert.strictEqual(r.store.entries.length, 0);
			await assert.rejects(r.files.read('proposal.txt', { maxBytes: 100 }));
			r.controller.dispose();
		}
	});
	test('Stop immediately followed by disposal still consumes instead of reviving cancellation', async () => {
		const r = await pending();
		const stopping = r.controller.handle({ type: 'stop' });
		await stopping;
		r.controller.dispose(); await r.turn;
		assert.strictEqual(r.store.entries.length, 0);
	});
});

suite('recovery journal validation and atomic claims', () => {
	const record: RecoveryRecord = { version: 1, workspace: '/test', call: { id: 'call', name: 'write_file', input: { path: 'a.txt', content: 'hi' } }, before: null, diff: '{}' };
	test('rejects versions, unsupported tools, secret files, oversized data and extra input', () => {
		assert.ok(parseRecovery(record));
		for (const raw of [{ ...record, version: 2 }, { ...record, call: { ...record.call, name: 'run_command' } }, { ...record, call: { ...record.call, input: { path: '.env', content: 'x' } } }, { ...record, before: 'x'.repeat(1_000_001) }, { ...record, call: { ...record.call, input: { path: 'x', content: 'y', approved: true } } }]) { assert.strictEqual(parseRecovery(raw), undefined); }
	});
	test('workspace binding and exact edit baseline fail closed', async () => {
		const files = new FakeFileSystem({ files: { 'a.txt': 'old' } });
		const deps = { store: new Store(), files, workspace: () => '/wrong' };
		await assert.rejects(reviewRecovery(deps, record, new AbortController().signal));
		assert.strictEqual(await captureRecovery(deps, record.call, { id: 'r', callId: 'c', kind: 'create_file', risk: 'write', summary: 'create', subAgent: true, change: 'create' }), undefined);
	});
	for (const [label, before, after] of [
		['large search at the core file limit', 'x'.repeat(EDIT_FILE_MAX_BYTES), 'short'],
		['large replacement beyond the core file read limit', 'old', 'y'.repeat(EDIT_FILE_MAX_BYTES + 1)],
	] as const) {
		test(`recovery preserves ${label} and requires approval before writing`, async () => {
			const files = new FakeFileSystem({ files: { 'large.txt': before } });
			const deps = { store: new Store(), files, workspace: () => '/test' };
			const call = { id: 'large-edit', name: 'edit_file', input: { path: 'large.txt', search: before, replace: after } };
			const signal = new AbortController().signal;
			const prepared = prepareCall(new ToolRegistry(createEditTools(files)), call);
			const review = await prepared.review!({ signal });
			assert.ok(review.ok);
			const saved = await captureRecovery(deps, call, { ...review.approval, id: 'approval', callId: call.id, risk: 'write' });
			assert.ok(saved);
			const parsed = parseRecovery(JSON.parse(JSON.stringify(saved)));
			assert.ok(parsed);
			assert.deepStrictEqual(parsed.call.input, call.input);
			const restored = await reviewRecovery(deps, parsed, signal);
			assert.strictEqual((await files.read('large.txt', { maxBytes: EDIT_FILE_MAX_BYTES + 2 })).text, before);
			assert.strictEqual((await restored.prepared.run({ signal, approved: false })).ok, false);
			assert.strictEqual((await files.read('large.txt', { maxBytes: EDIT_FILE_MAX_BYTES + 2 })).text, before);
			assert.ok((await restored.prepared.run({ signal, approved: true })).ok);
			assert.strictEqual((await files.read('large.txt', { maxBytes: EDIT_FILE_MAX_BYTES + 2 })).text, after);
		});
	}
	test('large edits remain bounded by the journal and file creation keeps the core content limit', () => {
		const write = (size: number) => ({ ...record, call: { ...record.call, input: { path: 'a.txt', content: 'x'.repeat(size) } } });
		assert.ok(parseRecovery(write(WRITE_FILE_MAX_CHARS)));
		assert.strictEqual(parseRecovery(write(WRITE_FILE_MAX_CHARS + 1)), undefined);
		const edit = { ...record, before: 'old', call: { id: 'edit', name: 'edit_file', input: { path: 'a.txt', search: 'old', replace: 'x'.repeat(RECOVERY_MAX_CHARS) } } };
		assert.strictEqual(parseRecovery(edit), undefined);
	});
	test('edit recovery retains the entire baseline and safely runs only the reviewed edit', async () => {
		const files = new FakeFileSystem({ files: { 'a.txt': 'old\ncontext' } });
		const deps = { store: new Store(), files, workspace: () => '/test' };
		const call = { id: 'edit', name: 'edit_file', input: { path: 'a.txt', search: 'old', replace: 'new' } };
		const prepared = prepareCall(new ToolRegistry(createEditTools(files)), call);
		const signal = new AbortController().signal;
		const review = await prepared.review!({ signal });
		assert.ok(review.ok);
		const saved = await captureRecovery(deps, call, { ...review.approval, id: 'approval', callId: call.id, risk: 'write' });
		assert.ok(saved);
		const restored = await reviewRecovery(deps, saved, signal);
		assert.strictEqual((await files.read('a.txt', { maxBytes: 100 })).text, 'old\ncontext');
		assert.ok((await restored.prepared.run({ signal, approved: true })).ok);
		assert.strictEqual((await files.read('a.txt', { maxBytes: 100 })).text, 'new\ncontext');
		await assert.rejects(reviewRecovery(deps, saved, signal));
	});
	test('independent Node adapters atomically claim once and do not restore claimed records', async () => {
		const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mittr-approval-'));
		try {
			const a = new NodeApprovalRecoveryStore(directory), b = new NodeApprovalRecoveryStore(directory);
			await a.save(record);
			const [entry] = await a.load();
			const results = await Promise.all([a.consume(entry), b.consume(entry)]);
			assert.strictEqual(results.filter(Boolean).length, 1);
			assert.deepStrictEqual(await a.load(), []);
			const id = await a.save(record);
			await fs.rename(path.join(directory, `${id}.json`), path.join(directory, `${id}.claimed`));
			assert.deepStrictEqual(await b.load(), []);
		} finally { await fs.rm(directory, { recursive: true, force: true }); }
	});
	test('tampering after load cannot authorize the changed record', async () => {
		const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mittr-approval-'));
		try {
			const store = new NodeApprovalRecoveryStore(directory);
			const id = await store.save(record);
			const [entry] = await store.load();
			await fs.writeFile(path.join(directory, `${id}.json`), JSON.stringify({ ...record, workspace: '/other' }));
			assert.strictEqual(await store.consume(entry), false);
			assert.deepStrictEqual(await store.load(), []);
		} finally { await fs.rm(directory, { recursive: true, force: true }); }
	});
});
