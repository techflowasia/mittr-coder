import * as assert from 'assert';
import { NO_CHROME, browserPolicy, launchBrowser } from './browser-rig';

suite('The browser tests: running and skipping', () => {
	test('they run by default, skip only when asked for, and a skip is refused in CI', () => {
		assert.strictEqual(browserPolicy({}), 'run');
		assert.strictEqual(browserPolicy({ CI: 'true' }), 'run');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: '0' }), 'run');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: 'yes' }), 'run', 'only 1 skips');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: '1' }), 'skip');
		assert.strictEqual(browserPolicy({ MITTR_SKIP_BROWSER: '1', CI: 'true' }), 'refuse');
	});

	test('a Chrome that cannot be started is explained with what to do', async () => {
		await assert.rejects(launchBrowser({ executablePath: '/nonexistent/chrome' }), (error: Error) => error.message.startsWith(NO_CHROME) && /MITTR_SKIP_BROWSER=1/.test(error.message));
	});
});
