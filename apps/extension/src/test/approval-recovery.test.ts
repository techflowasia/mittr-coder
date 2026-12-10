import * as assert from 'assert';
import { ChatViewProvider } from '../chat-view';

suite('recovery startup boundary', () => {
	test('waits for recovery to finish but never reveals the chat itself', async () => {
		for (const pending of [false, true]) {
			let reveals = 0;
			let checked = 0;
			const target = {
				ensureController: () => ({ hasRecoveredApproval: async () => { checked++; return pending; } }),
				focus: async () => { reveals++; },
			};
			await ChatViewProvider.prototype.restorePendingApproval.call(target as unknown as ChatViewProvider);
			assert.strictEqual(checked, 1, `recovery was checked (recovered proposal: ${pending})`);
			assert.strictEqual(reveals, 0, `recovery must leave the reveal to the activation (recovered proposal: ${pending})`);
		}
	});

	test('a failed recovery check is reported to the caller', async () => {
		const target = {
			ensureController: () => ({ hasRecoveredApproval: async () => { throw new Error('journal unreadable'); } }),
			focus: async () => assert.fail('must not reveal'),
		};
		await assert.rejects(ChatViewProvider.prototype.restorePendingApproval.call(target as unknown as ChatViewProvider), /journal unreadable/);
	});
});
