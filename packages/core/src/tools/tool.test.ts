import * as assert from 'node:assert';
import { test } from 'node:test';
import { asObject, positiveIntField, stringField } from './input';
import { capResult, MAX_TOOL_RESULT_CHARS, prepareCall, ToolRegistry, type Tool } from './tool';

function tool(name: string, overrides: Partial<Tool> = {}): Tool {
	return {
		name,
		description: `${name} tool`,
		inputSchema: { type: 'object' },
		risk: 'read',
		prepare: (input) => ({ ok: true, invocation: { summary: `Run ${name} ${JSON.stringify(input)}`, run: async () => ({ ok: true, text: 'done' }) } }),
		...overrides,
	};
}
const live = () => ({ signal: new AbortController().signal });

test('the registry lists definitions in registration order and refuses duplicate names', () => {
	const registry = new ToolRegistry([tool('read_file'), tool('list_files')]);
	assert.deepStrictEqual(registry.definitions(), [
		{ name: 'read_file', description: 'read_file tool', inputSchema: { type: 'object' } },
		{ name: 'list_files', description: 'list_files tool', inputSchema: { type: 'object' } },
	]);
	assert.strictEqual(registry.size, 2);
	assert.throws(() => new ToolRegistry([tool('a'), tool('a')]), /registered twice/);
	assert.strictEqual(new ToolRegistry().definitions().length, 0);
});

test('an unknown tool is a failed output that names what is available, and runs nothing', async () => {
	const prepared = prepareCall(new ToolRegistry([tool('read_file')]), { id: 'c1', name: 'delete_all', input: {} });
	const output = await prepared.run(live());
	assert.strictEqual(output.ok, false);
	assert.match(output.text, /Unknown tool "delete_all"\. Available tools: read_file\./);
	assert.strictEqual(prepared.summary, 'Use delete_all');
	const none = await prepareCall(new ToolRegistry(), { id: 'c1', name: 'x', input: {} }).run(live());
	assert.match(none.text, /No tools are available/);
});

test('input that does not validate is a failed output with the reason, and the tool does not run', async () => {
	let ran = false;
	const strict = tool('read_file', {
		prepare: (input) => {
			const obj = asObject(input);
			if (!obj.ok) {
				return { ok: false, reason: obj.reason };
			}
			const path = stringField(obj.value, 'path', true);
			if (!path.ok) {
				return { ok: false, reason: path.reason };
			}
			return { ok: true, invocation: { summary: `Read ${path.value}`, run: async () => ((ran = true), { ok: true, text: 'x' }) } };
		},
	});
	const registry = new ToolRegistry([strict]);
	for (const input of [undefined, 'oops', [], {}, { path: 5 }]) {
		const output = await prepareCall(registry, { id: 'c', name: 'read_file', input }).run(live());
		assert.strictEqual(output.ok, false);
		assert.match(output.text, /^Invalid input for read_file: /);
	}
	assert.strictEqual(ran, false);
});

test('a tool that throws becomes a failed output with the reason', async () => {
	const boom = tool('boom', {
		prepare: () => ({ ok: true, invocation: { summary: 'Boom', run: async () => { throw new Error('disk on fire'); } } }),
	});
	const output = await prepareCall(new ToolRegistry([boom]), { id: 'c', name: 'boom', input: {} }).run(live());
	assert.deepStrictEqual(output, { ok: false, text: 'boom failed: disk on fire' });
});

test('a valid call keeps its summary and returns the tool output', async () => {
	const prepared = prepareCall(new ToolRegistry([tool('read_file')]), { id: 'c', name: 'read_file', input: { path: 'a' } });
	assert.strictEqual(prepared.summary, 'Run read_file {"path":"a"}');
	assert.deepStrictEqual(await prepared.run(live()), { ok: true, text: 'done' });
});

test('an oversized result is cut at the limit on a line boundary and says so', async () => {
	const line = 'x'.repeat(99) + '\n';
	const big = tool('big', {
		prepare: () => ({ ok: true, invocation: { summary: 'Big', run: async () => ({ ok: true, text: line.repeat(2500) }) } }),
	});
	const output = await prepareCall(new ToolRegistry([big]), { id: 'c', name: 'big', input: {} }).run(live());
	assert.strictEqual(output.ok, true);
	assert.ok(output.text.length < MAX_TOOL_RESULT_CHARS + 100);
	assert.ok(output.text.endsWith(`[Result cut at ${MAX_TOOL_RESULT_CHARS} characters.]`));
	const kept = output.text.replace(/\n\[Result cut.*$/, '');
	assert.ok(kept.split('\n').every((l) => l.length === 99), 'only whole lines are kept');
});

test('capResult leaves short text alone and handles text with no newline', () => {
	assert.strictEqual(capResult('short'), 'short');
	assert.strictEqual(capResult('abcdef', 3), 'abc\n[Result cut at 3 characters.]');
});

test('a call that is cancelled before it starts, or that ends because of the cancel, reports cancelled', async () => {
	const controller = new AbortController();
	controller.abort();
	const never = tool('slow', { prepare: () => ({ ok: true, invocation: { summary: 'Slow', run: async () => ({ ok: true, text: 'should not run' }) } }) });
	const registry = new ToolRegistry([never]);
	assert.deepStrictEqual(await prepareCall(registry, { id: 'c', name: 'slow', input: {} }).run({ signal: controller.signal }), {
		ok: false,
		text: 'Cancelled.',
		code: 'cancelled',
	});

	const during = new AbortController();
	const aborting = tool('aborting', {
		prepare: () => ({ ok: true, invocation: { summary: 'A', run: async () => { during.abort(); throw new DOMException('aborted', 'AbortError'); } } }),
	});
	const output = await prepareCall(new ToolRegistry([aborting]), { id: 'c', name: 'aborting', input: {} }).run({ signal: during.signal });
	assert.deepStrictEqual(output, { ok: false, text: 'Cancelled.', code: 'cancelled' });
});

test('input helpers accept the right shapes and explain the wrong ones', () => {
	assert.strictEqual(asObject({}).ok, true);
	for (const bad of [null, [], 'x', 3]) {
		assert.strictEqual(asObject(bad).ok, false);
	}
	assert.deepStrictEqual(stringField({ a: 'x' }, 'a', true), { ok: true, value: 'x' });
	assert.deepStrictEqual(stringField({}, 'a', false), { ok: true, value: undefined });
	assert.deepStrictEqual(stringField({}, 'a', true), { ok: false, reason: '"a" is required.' });
	assert.deepStrictEqual(stringField({ a: 1 }, 'a', false), { ok: false, reason: '"a" must be text.' });
	assert.deepStrictEqual(positiveIntField({ n: 3 }, 'n'), { ok: true, value: 3 });
	assert.deepStrictEqual(positiveIntField({}, 'n'), { ok: true, value: undefined });
	for (const bad of [0, -1, 1.5, '2', NaN]) {
		assert.strictEqual(positiveIntField({ n: bad }, 'n').ok, false, String(bad));
	}
});

test('cancelling ends the call at once even when the tool ignores the signal and never finishes', async () => {
	const controller = new AbortController();
	let finished = false;
	const stuck = tool('stuck', {
		prepare: () => ({
			ok: true,
			invocation: {
				summary: 'Stuck',
				// Ignores the signal and never resolves, like a read of a pipe or a dead network drive.
				run: () => new Promise<never>(() => undefined).finally(() => { finished = true; }),
			},
		}),
	});
	const running = prepareCall(new ToolRegistry([stuck]), { id: 'c', name: 'stuck', input: {} }).run({ signal: controller.signal });
	setTimeout(() => controller.abort(), 10);
	const output = await Promise.race([running, new Promise<string>((resolve) => setTimeout(() => resolve('HUNG'), 500))]);
	assert.deepStrictEqual(output, { ok: false, text: 'Cancelled.', code: 'cancelled' });
	assert.strictEqual(finished, false);
});

test('a tool that finishes on its own is not affected by the cancellation listener', async () => {
	const controller = new AbortController();
	const quick = tool('quick');
	const out = await prepareCall(new ToolRegistry([quick]), { id: 'c', name: 'quick', input: {} }).run({ signal: controller.signal });
	assert.deepStrictEqual(out, { ok: true, text: 'done' });
	controller.abort(); // after the call is over: nothing should happen, and no unhandled rejection
	await new Promise((resolve) => setTimeout(resolve, 5));
});

const secretNeed = { kind: 'secret_read' as const, summary: 'Read .env', path: '.env', refusal: '.env is excluded because it may contain secrets.' };

test('a call that needs approval exposes the need and the tool risk; one that does not exposes none', () => {
	const needing = tool('needing', {
		risk: 'read',
		prepare: () => ({ ok: true, invocation: { summary: 'Read .env', approval: secretNeed, run: async () => ({ ok: true, text: 'x' }) } }),
	});
	const registry = new ToolRegistry([needing, tool('plain')]);
	const withNeed = prepareCall(registry, { id: 'c1', name: 'needing', input: {} });
	assert.deepStrictEqual(withNeed.approval, secretNeed);
	assert.strictEqual(withNeed.risk, 'read');
	const without = prepareCall(registry, { id: 'c2', name: 'plain', input: {} });
	assert.strictEqual(without.approval, undefined);
	assert.strictEqual('approval' in without, false);
	const unknown = prepareCall(registry, { id: 'c3', name: 'nope', input: {} });
	assert.strictEqual(unknown.approval, undefined);
	assert.strictEqual(unknown.risk, undefined);
});

test('run gives the tool the call id, and "approved" only when the caller says so', async () => {
	const seen: Array<{ callId: string; approved: boolean | undefined }> = [];
	const spy = tool('spy', {
		prepare: () => ({
			ok: true,
			invocation: { summary: 'Spy', run: async (context) => (seen.push({ callId: context.callId, approved: context.approved }), { ok: true, text: 'done' }) },
		}),
	});
	const prepared = prepareCall(new ToolRegistry([spy]), { id: 'call-42', name: 'spy', input: {} });
	await prepared.run({ signal: new AbortController().signal });
	await prepared.run({ signal: new AbortController().signal, approved: true });
	assert.deepStrictEqual(seen, [
		{ callId: 'call-42', approved: undefined },
		{ callId: 'call-42', approved: true },
	]);
});

test('extend returns a registry with one more tool, leaves the original alone, and refuses a duplicate name', () => {
	const original = new ToolRegistry([tool('a')]);
	const extended = original.extend(tool('b'));
	assert.deepStrictEqual(extended.names(), ['a', 'b']);
	assert.deepStrictEqual(original.names(), ['a']);
	assert.throws(() => extended.extend(tool('a')), /registered twice/);
	assert.deepStrictEqual(extended.definitions().map((d) => d.name), ['a', 'b']);
});
