import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { checkRequest } from '../gate';
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from '../headers';
import { BUILT_IN_PAGE, staticFor } from '../static';
import { AttemptLimiter, bearerOf, createToken, tokenMatches } from '../token';

suite('Token', () => {
	test('a token is 43 characters of base64url, and two are never the same', () => {
		const a = createToken();
		assert.match(a, /^[A-Za-z0-9_-]{43}$/);
		assert.notStrictEqual(a, createToken());
	});

	test('only the exact token matches: not another, not a prefix, not a longer one, not empty, not missing', () => {
		const token = createToken();
		assert.strictEqual(tokenMatches(token, token), true);
		for (const bad of [undefined, '', token.slice(0, -1), `${token}x`, token.toUpperCase() === token ? token.toLowerCase() : token.toUpperCase(), 'x'.repeat(500), ` ${token}`]) {
			assert.strictEqual(tokenMatches(token, bad), false, String(bad));
		}
	});

	test('the comparison does not throw for very long or odd input', () => {
		assert.strictEqual(tokenMatches('abc', 'x'.repeat(1_000_000)), false);
		assert.strictEqual(tokenMatches('abc', '\u0000\u202E'), false);
	});

	test('a bearer header gives the token, and anything else gives nothing', () => {
		assert.strictEqual(bearerOf('Bearer abc'), 'abc');
		for (const bad of [undefined, '', 'bearer abc', 'Bearer', 'Bearer ', 'Basic abc', 'Bearer a b', 'Bearer  abc', 'abc']) {
			assert.strictEqual(bearerOf(bad), undefined, String(bad));
		}
	});
});

suite('Attempt limiter', () => {
	const clock = () => {
		const state = { now: 1_000_000 };
		return { state, now: () => state.now };
	};

	test('nine failures do not lock, the tenth does, and the lock ends a minute after the last failure', () => {
		const c = clock();
		const limiter = new AttemptLimiter({ now: c.now });
		for (let i = 0; i < 9; i++) {
			limiter.recordFailure();
		}
		assert.strictEqual(limiter.locked, false);
		limiter.recordFailure();
		assert.strictEqual(limiter.locked, true);
		c.state.now += 59_999;
		assert.strictEqual(limiter.locked, true);
		c.state.now += 2;
		assert.strictEqual(limiter.locked, false);
	});

	test('a failure while locked extends the lock', () => {
		const c = clock();
		const limiter = new AttemptLimiter({ now: c.now });
		for (let i = 0; i < 10; i++) {
			limiter.recordFailure();
		}
		c.state.now += 50_000;
		limiter.recordFailure();
		c.state.now += 50_000;
		assert.strictEqual(limiter.locked, true, 'still locked 100 seconds after the lock began');
		c.state.now += 11_000;
		assert.strictEqual(limiter.locked, false);
	});

	test('failures spread over more than a minute never add up to a lock', () => {
		const c = clock();
		const limiter = new AttemptLimiter({ now: c.now });
		for (let i = 0; i < 100; i++) {
			limiter.recordFailure();
			c.state.now += 7_000;
		}
		assert.strictEqual(limiter.locked, false);
	});

	test('memory is bounded: only the newest failures are kept', () => {
		const limiter = new AttemptLimiter({ now: () => 5 });
		for (let i = 0; i < 100_000; i++) {
			limiter.recordFailure();
		}
		assert.ok(limiter.remembered <= 10);
	});
});

suite('Request gate', () => {
	const port = 4321;
	const ok = (headers: Parameters<typeof checkRequest>[0]) => checkRequest(headers, port).ok;

	test('Host must be 127.0.0.1 or localhost with the server\'s port, in any case', () => {
		for (const host of ['127.0.0.1:4321', 'localhost:4321', 'LOCALHOST:4321', 'LocalHost:4321']) {
			assert.strictEqual(ok({ host }), true, host);
		}
		for (const host of [undefined, '', 'evil.example:4321', 'evil.example', '127.0.0.1', 'localhost', '127.0.0.1:80', 'localhost:4322', 'localhost.:4321', '127.0.0.1.evil.example:4321', 'evil.example:4321@127.0.0.1:4321', '[::1]:4321', '0.0.0.0:4321', '127.0.0.1:4321 ', 'localhost:4321.evil.example']) {
			assert.strictEqual(ok({ host }), false, String(host));
		}
	});

	test('an Origin, when there is one, must be the server\'s own address', () => {
		const host = '127.0.0.1:4321';
		assert.strictEqual(ok({ host }), true, 'no Origin is fine (a command-line client)');
		for (const origin of ['http://127.0.0.1:4321', 'http://localhost:4321', 'HTTP://LOCALHOST:4321']) {
			assert.strictEqual(ok({ host, origin }), true, origin);
		}
		for (const origin of ['null', '', 'https://evil.example', 'http://evil.example:4321', 'https://127.0.0.1:4321', 'http://127.0.0.1:4322', 'http://127.0.0.1:4321.evil.example', 'http://127.0.0.1:4321/', 'file://']) {
			assert.strictEqual(ok({ host, origin }), false, origin);
		}
	});

	test('fetch metadata, when sent, must say same-origin or none', () => {
		const host = 'localhost:4321';
		assert.strictEqual(ok({ host, secFetchSite: 'same-origin' }), true);
		assert.strictEqual(ok({ host, secFetchSite: 'none' }), true);
		for (const secFetchSite of ['cross-site', 'same-site', '', 'Same-Origin']) {
			assert.strictEqual(ok({ host, secFetchSite }), false, secFetchSite);
		}
	});

	test('each refusal says which check it was', () => {
		assert.deepStrictEqual(checkRequest({ host: 'x:1' }, 1), { ok: false, reason: 'host' });
		assert.deepStrictEqual(checkRequest({ host: 'localhost:1', origin: 'https://x' }, 1), { ok: false, reason: 'origin' });
		assert.deepStrictEqual(checkRequest({ host: 'localhost:1', secFetchSite: 'cross-site' }, 1), { ok: false, reason: 'fetch-site' });
	});
});

suite('Headers', () => {
	test('every response is not cached, not sniffed, without a Referer, same-origin, and never framed', () => {
		assert.deepStrictEqual(SECURITY_HEADERS, {
			'Cache-Control': 'no-store',
			'X-Content-Type-Options': 'nosniff',
			'Referrer-Policy': 'no-referrer',
			'Cross-Origin-Resource-Policy': 'same-origin',
			'X-Frame-Options': 'DENY',
		});
	});

	test('the policy allows only the server\'s own script and style and connections to itself, and nothing inline or remote', () => {
		assert.match(CONTENT_SECURITY_POLICY, /^default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'$/);
		assert.doesNotMatch(CONTENT_SECURITY_POLICY, /unsafe|https?:|\*/);
	});
});

suite('Static files', () => {
	let dir: string;
	setup(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-static-'));
		for (const name of ['index.html', 'index.js', 'index.css', 'index.js.map', 'secret.txt']) {
			fs.writeFileSync(path.join(dir, name), `file ${name}`);
		}
		fs.writeFileSync(path.join(path.dirname(dir), 'outside.txt'), 'outside');
	});
	teardown(() => fs.rmSync(dir, { recursive: true, force: true }));

	test('the page, its script and its style are served with their types', () => {
		assert.deepStrictEqual(staticFor('/', dir)?.type, 'text/html; charset=utf-8');
		assert.strictEqual(staticFor('/', dir)?.page, true);
		assert.strictEqual(String(staticFor('/index.html', dir)?.body), 'file index.html');
		assert.strictEqual(staticFor('/index.js', dir)?.type, 'text/javascript; charset=utf-8');
		assert.strictEqual(staticFor('/index.css', dir)?.type, 'text/css; charset=utf-8');
		assert.strictEqual(staticFor('/index.js', dir)?.page, false);
	});

	test('nothing else is served: other files, a source map, traversal, encoded paths, folders, prototype names', () => {
		for (const bad of ['/index.js.map', '/secret.txt', '/../outside.txt', '/..%2foutside.txt', '/%2e%2e/outside.txt', '/./index.js', '//index.js', '/index.js/', '/INDEX.JS', '/index.js?x=1', '', 'index.js', '/__proto__', '/constructor', '/toString', '/hasOwnProperty', '/api/events', '/.env']) {
			assert.strictEqual(staticFor(bad, dir), undefined, bad);
		}
	});

	test('a file that is missing from the folder is a 404, not an error', () => {
		fs.rmSync(path.join(dir, 'index.css'));
		assert.strictEqual(staticFor('/index.css', dir), undefined);
	});

	test('without a folder only the built-in page exists, and it has no script and no style', () => {
		assert.strictEqual(staticFor('/', undefined)?.body, BUILT_IN_PAGE);
		assert.strictEqual(staticFor('/index.js', undefined), undefined);
		assert.strictEqual(staticFor('/index.css', undefined), undefined);
		assert.doesNotMatch(BUILT_IN_PAGE, /<script|<style|style=|on[a-z]+=|<link|<img|<iframe/i);
	});
});

suite('scratch: deliberately failing', () => {
	test('this test fails on purpose to prove CI goes red', () => {
		assert.fail('deliberate failure for the CI check');
	});
});
