import * as assert from 'assert';
import { EventEmitter } from 'events';
import { browserPolicy, launchBrowser, monitorBrowser } from './browser-rig';

suite('The browser tests: running and skipping', () => {
	test('they run by default, skip only when asked for, and a skip is refused in CI', () => {
		assert.strictEqual(browserPolicy({}), 'run');
		assert.strictEqual(browserPolicy({ CI: 'true' }), 'run');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: '0' }), 'run');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: 'yes' }), 'run', 'only 1 skips');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: '1' }), 'skip');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: '1', CI: 'true' }), 'refuse');
	});

	test('a missing revision fails before launch with provisioning and skip instructions', async () => {
		await assert.rejects(launchBrowser({
			executablePath: () => '/nonexistent/chromium',
			launch: async () => assert.fail('must not fall back'),
		}), /missing.*pnpm --filter @mittr\/cli exec playwright-core install --no-shell chromium.*MITTR_SKIP_BROWSER=1/);
	});

	test('only full headless Chromium is attempted and startup errors omit raw logs', async () => {
		const attempts: unknown[] = [];
		await assert.rejects(launchBrowser({
			executablePath: () => process.execPath,
			launch: async options => {
				attempts.push(options);
				throw new Error('token=private');
			},
		}), (error: Error) => /launch failed.*DEBUG=pw:browser/.test(error.message) && !error.message.includes('private'));
		assert.deepStrictEqual(attempts, [{ channel: 'chromium', headless: true }]);
	});

	class FakeBrowser extends EventEmitter {
		version() { return '156'; }
		isConnected() { return true; }
		async close() { this.emit('disconnected'); }
	}

	test('an early disconnect is reported at teardown, not thrown over the original failure', async () => {
		const browser = new FakeBrowser();
		const finish = monitorBrowser(browser);
		const original = new Error('first failure');
		assert.throws(() => {
			try { throw original; } finally { browser.emit('disconnected', 'token=private page text'); }
		}, error => error === original);
		await assert.rejects(finish(), (error: Error) => /156 disconnected before teardown/.test(error.message) && !/private|page text/.test(error.message));
	});

	test('a disconnect after the final page still fails the suite', async () => {
		const browser = new FakeBrowser();
		const finish = monitorBrowser(browser);
		browser.emit('disconnected');
		await assert.rejects(finish(), /disconnected before teardown/);
	});

	test('the disconnect caused by closing the suite browser is expected', async () => {
		await monitorBrowser(new FakeBrowser())();
	});
});
