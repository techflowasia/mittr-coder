import * as assert from 'assert';
import { PANEL_TITLE, WAITING_MESSAGE, shouldNotify, waitingTitle } from '../attention';

suite('Waiting alert', () => {
	test('the tab title shows a count while something waits and the plain name otherwise', () => {
		assert.strictEqual(waitingTitle(0), 'Mittr Code');
		assert.strictEqual(waitingTitle(1), 'Mittr Code (1)');
		assert.strictEqual(waitingTitle(2), 'Mittr Code (2)');
		assert.strictEqual(PANEL_TITLE, 'Mittr Code');
	});

	test('a notification is shown when a request starts waiting and the tab is behind', () => {
		assert.strictEqual(shouldNotify(0, 1, false), true);
	});

	test('no notification when the tab is already in front', () => {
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
