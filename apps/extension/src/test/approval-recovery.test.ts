import * as assert from 'assert';
import { ChatViewProvider } from '../chat-view';

suite('recovery startup reveal boundary', () => {
	test('reveals only when initialization reports a recovered pending request', async () => {
		let pending = false;
		let reveals = 0;
		const target = {
			ensureController: () => ({ hasRecoveredApproval: async () => pending }),
			focus: async () => { reveals++; },
		};
		await ChatViewProvider.prototype.restorePendingApproval.call(target as unknown as ChatViewProvider);
		assert.strictEqual(reveals, 0);
		pending = true;
		await ChatViewProvider.prototype.restorePendingApproval.call(target as unknown as ChatViewProvider);
		assert.strictEqual(reveals, 1);
	});
});
