import * as assert from 'assert';
import { EventEmitter } from 'events';
import { browserPolicy, describeFailure, launchBrowser, monitorBrowser, redactTokens, reportIfFailed, type WatchedPage } from './browser-rig';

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

suite('The browser tests: failure reports', () => {
	test('tokens are removed from a report, in an address fragment, a query or free text', () => {
		const token = 'A'.repeat(43);
		const text = redactTokens(`http://127.0.0.1:4100/#token=${token} and /api/x?token=${token}&a=1, "token=${token}"`);
		assert.ok(!text.includes(token), text);
		assert.strictEqual(text, 'http://127.0.0.1:4100/#token=[redacted] and /api/x?token=[redacted]&a=1, "token=[redacted]"');
	});

	test('a report names the test, the machine and each page, and holds no token', async () => {
		const token = 'B'.repeat(43);
		const page = {
			isClosed: () => false,
			viewportSize: () => ({ width: 320, height: 700 }),
			url: () => `http://127.0.0.1:4100/#token=${token}`,
			evaluate: async () => ({ ready: 'complete', visible: 'visible', focus: true, width: 320, scroll: 320 }),
		};
		const closed = { isClosed: () => true };
		const report = await describeFailure({
			test: '320px: the history list fits',
			durationMs: 1234,
			pages: [
				{ page, api: ['/api/events', `/api/x?token=${token}`], errors: [], outside: [] } as unknown as WatchedPage,
				{ page: closed, api: [], errors: ['console: boom'], outside: ['http://example.com/'] } as unknown as WatchedPage,
			],
			serverStderr: `mittr serve listens on this computer only\nopen http://127.0.0.1:4100/#token=${token}\n`,
			modelRequests: 2,
		});
		assert.ok(!report.includes(token), report);
		assert.match(report, /^Browser test failed: 320px: the history list fits after 1234 ms\n/);
		assert.match(report, /machine: .*load .*CPUs.*screen locked: (true|false|unknown)/);
		assert.match(report, /fake model requests: 2/);
		assert.match(report, /page 1: url http:\/\/127\.0\.0\.1:4100\/#token=\[redacted\], viewport 320x700, \{"ready":"complete","visible":"visible","focus":true,"width":320,"scroll":320\}/);
		assert.match(report, /api calls \(2\): \/api\/events \/api\/x\?token=\[redacted\]/);
		assert.match(report, /page 2: closed\n.*\n  errors: \["console: boom"\]; outside requests: 1/);
		assert.match(report, /server stderr \(last lines\): .*listens on this computer only.*token=\[redacted\]/);
	});

	test('a page that cannot be read is reported, not thrown', async () => {
		const page = { isClosed: () => false, viewportSize: () => null, url: () => 'about:blank', evaluate: async () => { throw new Error('Target crashed\nstack'); } };
		const report = await describeFailure({ test: 't', pages: [{ page, api: [], errors: [], outside: [] } as unknown as WatchedPage], modelRequests: 0 });
		assert.match(report, /page 1: url about:blank, viewport default, \{"unavailable":"Target crashed"\}/);
	});

	test('a frozen page does not hold up the report', async function () {
		this.timeout(6_000);
		const page = { isClosed: () => false, viewportSize: () => null, url: () => 'about:blank', evaluate: () => new Promise(() => undefined) };
		const started = Date.now();
		const report = await describeFailure({ test: 't', pages: [{ page, api: [], errors: [], outside: [] } as unknown as WatchedPage], modelRequests: 0 });
		assert.ok(Date.now() - started < 4_000, `took ${Date.now() - started} ms`);
		assert.match(report, /\{"unavailable":"no answer within 2000 ms"\}/);
	});

	test('only a failed test is reported, and a report that cannot be made is printed instead of thrown', async () => {
		const printed: string[] = [];
		const test = (state: string) => ({ state, fullTitle: () => 'suite t', duration: 5 });
		const print = (text: string) => { printed.push(text); };
		const unreachable = (why: string) => (): { pages: WatchedPage[]; modelRequests: number } => assert.fail(why);
		await reportIfFailed(test('passed'), unreachable('not asked for a passing test'), print);
		await reportIfFailed(undefined, unreachable('not asked without a test'), print);
		assert.deepStrictEqual(printed, []);
		const token = 'C'.repeat(43);
		await reportIfFailed(test('failed'), (): { pages: WatchedPage[]; modelRequests: number } => { throw new Error(`no server at #token=${token}\nstack`); }, print);
		assert.deepStrictEqual(printed, ['Browser test failed: suite t (the failure report could not be made: no server at #token=[redacted])']);
		await reportIfFailed(test('failed'), () => ({ pages: [], modelRequests: 3 }), print);
		assert.match(printed[1], /^Browser test failed: suite t after 5 ms\n[\s\S]*fake model requests: 3$/);
	});
});
