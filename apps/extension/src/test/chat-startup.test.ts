import * as assert from 'assert';
import { introduceChat, startChat, type StartupSteps } from '../chat-startup';

function steps(overrides: Partial<StartupSteps> = {}) {
	const calls: string[] = [];
	const warnings: string[] = [];
	const logged: string[] = [];
	const value: StartupSteps = {
		restore: async () => { calls.push('restore'); },
		open: async () => { calls.push('open'); },
		warn: (message) => { warnings.push(message); },
		log: (message) => { logged.push(message); },
		...overrides,
	};
	return { value, calls, warnings, logged };
}

suite('Chat on every activation', () => {
	test('introduceChat opens each time it is called and keeps no state of its own', async () => {
		let opened = 0;
		await introduceChat(async () => { opened++; });
		await introduceChat(async () => { opened++; });
		assert.strictEqual(opened, 2);
	});

	test('introduceChat propagates a failure without retrying, and opens on the next activation', async () => {
		let attempts = 0;
		const open = async () => { if (++attempts === 1) { throw new Error('view unavailable'); } };
		await assert.rejects(introduceChat(open), /view unavailable/);
		assert.strictEqual(attempts, 1);
		await introduceChat(open);
		assert.strictEqual(attempts, 2);
	});

	test('the recovery check runs before the one reveal', async () => {
		const s = steps();
		await startChat(s.value);
		assert.deepStrictEqual(s.calls, ['restore', 'open']);
		assert.deepStrictEqual(s.warnings, []);
	});

	test('each activation reveals once, whatever happened on an earlier one', async () => {
		const s = steps();
		await startChat(s.value);
		await startChat(s.value);
		assert.deepStrictEqual(s.calls, ['restore', 'open', 'restore', 'open']);
	});

	test('a failed recovery check warns that no tool ran and still reveals the chat', async () => {
		const s = steps({ restore: async () => { throw new Error('journal unreadable'); } });
		await startChat(s.value);
		assert.deepStrictEqual(s.calls, ['open']);
		assert.deepStrictEqual(s.warnings, ['Could not restore interrupted file approvals. No recovered tool was executed.']);
		assert.strictEqual(s.logged.length, 1);
	});

	test('a failed reveal is reported with the manual command, not retried, and does not throw', async () => {
		let attempts = 0;
		const s = steps({ open: async () => { attempts++; throw new Error('view unavailable'); } });
		await startChat(s.value);
		assert.strictEqual(attempts, 1);
		assert.strictEqual(s.warnings.length, 1);
		assert.match(s.warnings[0] ?? '', /Mittr Code: Open Chat/);
		assert.strictEqual(s.logged.length, 1);
	});

	test('a failed check and a failed reveal are both reported', async () => {
		const s = steps({
			restore: async () => { throw new Error('a'); },
			open: async () => { throw new Error('b'); },
		});
		await startChat(s.value);
		assert.strictEqual(s.warnings.length, 2);
	});
});
