import * as assert from 'assert';
import { WAITING_MESSAGE, shouldNotify, waitingBadge } from '../attention';

suite('Waiting alert', () => {
	test('the icon shows how many requests wait, and nothing when none do', () => {
		assert.strictEqual(waitingBadge(0), undefined);
		assert.deepStrictEqual(waitingBadge(1), { value: 1, tooltip: 'Mittr Code is waiting for you.' });
		assert.strictEqual(waitingBadge(3)?.value, 3);
	});

	test('a notification is shown when a request starts waiting and the chat is not visible', () => {
		assert.strictEqual(shouldNotify(0, 1, false), true);
	});

	test('no notification when the chat is already visible', () => {
		assert.strictEqual(shouldNotify(0, 1, true), false);
	});

	test('no notification for a change that is not the start of waiting: more requests, fewer, or none', () => {
		assert.strictEqual(shouldNotify(1, 2, false), false);
		assert.strictEqual(shouldNotify(2, 1, false), false);
		assert.strictEqual(shouldNotify(1, 0, false), false);
		assert.strictEqual(shouldNotify(0, 0, false), false);
	});

	test('the notification text says the assistant is waiting for the user', () => {
		assert.match(WAITING_MESSAGE, /waiting for you/);
	});
});
