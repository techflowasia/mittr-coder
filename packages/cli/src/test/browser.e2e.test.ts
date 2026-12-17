import * as assert from 'assert';
import * as fs from 'fs';
import * as net from 'net';
import * as path from 'path';
import type { Browser, Page } from 'playwright-core';
import { WEB_DIR } from '@mittr/server';
import { browserPolicy, describeFailure, launchBrowser, monitorBrowser, watchedPage, type WatchedPage } from './browser-rig';
import { startCli, startServer, workspace, type LiveCli, type Reply, type SeenRequest, type Workspace } from './e2e-rig';

const policy = browserPolicy(process.env);
if (policy === 'skip') {
	console.warn('\n*** The browser tests are SKIPPED because MITTR_SKIP_BROWSER=1. The web page was not checked in a real browser. ***\n');
}
const edit = { name: 'edit_file', args: { path: 'src/a.ts', search: 'a = 1', replace: 'a = 2' } };
const WAIT = { timeout: 15_000 };

(policy === 'skip' ? suite.skip : suite)('The web page in a real browser (headless Chromium against mittr serve)', function () {
	this.timeout(60_000);
	let browser: Browser;
	let closeBrowser: (() => Promise<void>) | undefined;
	let ws: Workspace;
	let provider: Awaited<ReturnType<typeof startServer>>;
	let scenario: (request: SeenRequest, count: number) => Reply;
	let cli: LiveCli | undefined;
	const pages: WatchedPage[] = [];
	const aTs = () => fs.readFileSync(path.join(ws.work, 'src', 'a.ts'), 'utf8');

	suiteSetup(async () => {
		if (policy === 'refuse') {
			throw new Error('MITTR_SKIP_BROWSER=1 is not allowed in CI: the browser tests must run there.');
		}
		if (!fs.existsSync(path.join(WEB_DIR, 'index.html'))) {
			throw new Error(`The web page is not built (${WEB_DIR}/index.html is missing). Run pnpm run build:ui first; pnpm test does it for you.`);
		}
		browser = await launchBrowser();
		closeBrowser = monitorBrowser(browser);
	});
	suiteTeardown(async () => {
		await closeBrowser?.();
	});
	setup(async () => {
		scenario = () => ({ text: ['Hello ', 'from the fake model'] });
		provider = await startServer((request, count) => scenario(request, count));
		ws = workspace(provider.port);
		ws.writeConfig({});
	});
	teardown(async function () {
		const current = this.currentTest;
		if (current?.state === 'failed') {
			console.error(await describeFailure({ test: current.fullTitle(), durationMs: current.duration, pages, serverStderr: cli?.stderr(), modelRequests: provider.seen.length }));
		}
		await Promise.all(pages.splice(0).map((p) => p.close().catch(() => undefined)));
		cli?.child.kill('SIGKILL');
		cli = undefined;
		await provider.close();
		ws.cleanup();
	});

	/** Starts `mittr serve` in the temporary folder and returns where it is and how to reach it. */
	const serve = async (args: string[] = []) => {
		const started = startCli(ws, ['serve', '--trust', ...args]);
		cli = started;
		await started.waitFor((out, err) => out.includes('\n') && err.includes('listens on this computer only'), 'the address');
		const url = new URL(started.stdout().trim());
		return { cli: started, url: url.href, origin: url.origin, port: Number(url.port), token: url.hash.replace('#token=', '') };
	};
	const open = async (origin: string, options: { colorScheme?: 'light' | 'dark' } = {}) => {
		const watched = await watchedPage(browser, origin, options);
		pages.push(watched);
		return watched;
	};
	const composer = (page: Page) => page.getByLabel('Message');
	const send = async (page: Page, text: string) => {
		await composer(page).fill(text);
		await page.getByRole('button', { name: 'Send' }).click();
	};

	test('it loads under the real content policy with nothing from another origin, and the token leaves the address', async () => {
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor({ state: 'visible', ...WAIT });
		await composer(w.page).waitFor({ state: 'attached', ...WAIT });
		assert.strictEqual(await w.page.title(), 'Mittr Code');
		await w.page.getByRole('heading', { name: 'Mittr Code' }).waitFor(WAIT);
		assert.ok(await composer(w.page).isEnabled(), 'the page is connected (the composer is enabled, not the refusal page)');
		assert.strictEqual(await w.page.evaluate('location.hash'), '', 'the fragment is gone');
		assert.ok(!w.page.url().includes('token'), `the address is ${w.page.url()}`);
		assert.ok(w.api.includes('/api/events'), 'the page opened the stream');
		assert.ok(!(await w.page.content()).includes(s.token), 'the token is not in the page');
		await w.assertClean();
	});

	test('a reply streams in the page, in order', async () => {
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await send(w.page, 'say hello');
		await w.page.getByText('Hello from the fake model').waitFor(WAIT);
		await w.page.getByRole('button', { name: 'Send' }).waitFor(WAIT);
		assert.match(JSON.stringify(provider.seen[0].body.messages), /say hello/);
		await w.assertClean();
	});

	test('an edit waits in the page until Approve is clicked, and Reject keeps the file', async () => {
		// Every other request asks for the edit, the one after it ends the reply.
		scenario = (_request, count) => (count % 2 === 0 ? { tool: edit } : { text: [count === 1 ? 'Done.' : 'Understood.'] });
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await send(w.page, 'change it');
		const card = w.page.getByRole('group', { name: 'Approval needed' });
		await card.waitFor(WAIT);
		assert.strictEqual(aTs(), 'export const a = 1;\n', 'nothing changed before the click');
		await card.getByRole('button', { name: 'Approve' }).click();
		await w.page.getByText('Done.').waitFor(WAIT);
		assert.strictEqual(aTs(), 'export const a = 2;\n');

		fs.writeFileSync(path.join(ws.work, 'src', 'a.ts'), 'export const a = 1;\n');
		await send(w.page, 'change it again');
		const second = w.page.getByRole('group', { name: 'Approval needed' });
		await second.waitFor(WAIT);
		await second.getByRole('button', { name: 'Reject' }).click();
		await second.waitFor({ state: 'detached', ...WAIT });
		await w.page.getByRole('button', { name: 'Send' }).waitFor(WAIT);
		assert.strictEqual(aTs(), 'export const a = 1;\n', 'Reject kept the file');
		await w.assertClean();
	});

	test('Stop ends a running reply and the page can send again', async () => {
		scenario = (_request, count) => (count === 0 ? { hang: true } : { text: ['Back again.'] });
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await send(w.page, 'this will hang');
		await w.page.getByRole('button', { name: 'Stop' }).click();
		await w.page.getByRole('button', { name: 'Send' }).waitFor(WAIT);
		await send(w.page, 'second');
		await w.page.getByText('Back again.').waitFor(WAIT);
		await w.assertClean();
	});

	test('the @ picker offers files (never an ignored or secret-looking one), and a chosen file goes with the message', async () => {
		fs.writeFileSync(path.join(ws.work, '.gitignore'), 'ignored.txt\n');
		fs.writeFileSync(path.join(ws.work, 'ignored.txt'), 'IGNORED-TEXT');
		fs.writeFileSync(path.join(ws.work, '.env'), 'API_TOKEN=SECRET-VALUE');
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await composer(w.page).fill('look at @');
		const list = w.page.getByRole('listbox', { name: 'Files' });
		await list.getByRole('option', { name: /src\/a\.ts/ }).waitFor(WAIT);
		const offered = await list.innerText();
		assert.ok(!offered.includes('.env') && !offered.includes('ignored.txt'), offered);
		await list.getByRole('option', { name: /src\/a\.ts/ }).click();
		await w.page.getByRole('group', { name: 'Mentioned files' }).getByText('@src/a.ts').waitFor(WAIT);
		await composer(w.page).fill('what is in it?');
		await w.page.getByRole('button', { name: 'Send' }).click();
		await w.page.getByText('Hello from the fake model').waitFor(WAIT);
		const sent = JSON.stringify(provider.seen[0].body.messages);
		assert.match(sent, /export const a = 1;/);
		assert.ok(!sent.includes('SECRET-VALUE') && !sent.includes('IGNORED-TEXT'));
		await w.assertClean();
	});

	test('a wrong token, or none, shows the refusal page and nothing is retried', async () => {
		const s = await serve();
		const wrong = await open(s.origin);
		await wrong.page.goto(`${s.origin}/#token=${'x'.repeat(43)}`);
		await wrong.page.getByRole('alert').waitFor(WAIT);
		assert.match(await wrong.page.getByRole('alert').innerText(), /cannot use the server/);
		assert.strictEqual(await composer(wrong.page).count(), 0, 'no chat is shown');
		const calls = wrong.api.length;
		assert.ok(calls <= 1, `${calls} calls`);
		// A refusal is final: watch for longer than the first retry delay (1 s) and expect no new call.
		await new Promise((r) => setTimeout(r, 2_500));
		assert.strictEqual(wrong.api.length, calls, 'no retry after a refusal');
		const none = await open(s.origin);
		await none.page.goto(`${s.origin}/`);
		await none.page.getByRole('alert').waitFor(WAIT);
		assert.deepStrictEqual(none.api, [], 'no call at all without a token');
		// The browser logs each 401 as a failed resource; that is the refusal itself.
		await wrong.assertClean([/status of 401/]);
		await none.assertClean([/status of 401/]);
	});

	test('when the server stops the page says it is reconnecting, and when another server takes its place it explains the refusal and stops', async () => {
		const free = await new Promise<number>((resolve) => {
			const probe = net.createServer().listen(0, '127.0.0.1', () => {
				const port = (probe.address() as net.AddressInfo).port;
				probe.close(() => resolve(port));
			});
		});
		const first = await serve(['--port', String(free)]);
		const w = await open(first.origin);
		await w.page.goto(first.url);
		await composer(w.page).waitFor(WAIT);
		first.cli.child.kill('SIGTERM');
		await first.cli.exited;
		await w.page.getByRole('status').filter({ hasText: 'Reconnecting' }).waitFor(WAIT);
		assert.ok(await composer(w.page).isDisabled(), 'nothing can be typed while disconnected');
		const second = await serve(['--port', String(free)]);
		assert.notStrictEqual(second.token, first.token);
		await w.page.getByRole('alert').waitFor({ timeout: 30_000 });
		assert.match(await w.page.getByRole('alert').innerText(), /cannot use the server/);
		const calls = w.api.length;
		await new Promise((r) => setTimeout(r, 2_500));
		assert.strictEqual(w.api.length, calls, 'it stopped retrying');
	});

	test('only the typed draft is kept in the browser, for the tab', async () => {
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await composer(w.page).fill('half typed');
		await send(w.page, 'a real message');
		await w.page.getByText('Hello from the fake model').waitFor(WAIT);
		await composer(w.page).fill('half typed');
		const storage = (await w.page.evaluate(
			`(async () => ({ local: localStorage.length, session: Object.assign({}, sessionStorage), cookie: document.cookie, databases: (await indexedDB.databases()).length }))()`
		)) as { local: number; session: Record<string, string>; cookie: string; databases: number };
		assert.strictEqual(storage.local, 0);
		assert.strictEqual(storage.cookie, '');
		assert.strictEqual(storage.databases, 0);
		assert.deepStrictEqual(Object.keys(storage.session), ['mittr.draft']);
		assert.deepStrictEqual(JSON.parse(storage.session['mittr.draft']), { draft: 'half typed' });
		assert.ok(!JSON.stringify(storage).includes(s.token) && !JSON.stringify(storage).includes('Hello from the fake model'));
		// Opening the address again in the same tab brings the draft back; nothing else is restored.
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		assert.strictEqual(await composer(w.page).inputValue(), 'half typed');
		await w.assertClean();
	});

	test('the assistant asks to load a skill: the card names it, nothing is sent before Approve, and Reject sends no text', async () => {
		const SKILL = '---\nname: alpha\ndescription: Say hello\n---\n\nALPHA-STEPS\n';
		fs.mkdirSync(path.join(ws.work, '.agents', 'skills', 'alpha'), { recursive: true });
		fs.writeFileSync(path.join(ws.work, '.agents', 'skills', 'alpha', 'SKILL.md'), SKILL);
		// Every other request asks for the skill, the one after it ends the reply.
		scenario = (_request, count) => (count % 2 === 0 ? { tool: { name: 'load_skill', args: { name: 'alpha' } } } : { text: [count === 1 ? 'Loaded.' : 'Understood.'] });
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await send(w.page, 'greet me');
		const card = w.page.getByRole('group', { name: 'Approval needed' });
		await card.waitFor(WAIT);
		const shown = await card.innerText();
		assert.match(shown, /The assistant asks to load a skill/);
		assert.match(shown, /Skill: alpha/);
		assert.match(shown, /From the skill file: Say hello/);
		assert.match(shown, /the text of this skill is sent to /);
		assert.ok(!shown.includes('ALPHA-STEPS'), 'the card does not hold the skill text');
		await new Promise((resolve) => setTimeout(resolve, 300));
		assert.strictEqual(provider.seen.length, 1, 'the reply waits for the click');
		assert.ok(!JSON.stringify(provider.seen.map((r) => r.body)).includes('ALPHA-STEPS'));
		await card.getByRole('button', { name: 'Approve' }).click();
		await w.page.getByText('Loaded.').waitFor(WAIT);
		assert.match(JSON.stringify(provider.seen[1].body.messages), /<skill name=\\"alpha\\" truncated=\\"false\\">/);
		assert.strictEqual(await w.page.getByRole('group', { name: 'Chosen skill' }).count(), 0, 'no chip: the user did not choose it');
		await send(w.page, 'again');
		await card.waitFor(WAIT);
		const before = provider.seen.length;
		await card.getByRole('button', { name: 'Reject' }).click();
		await w.page.getByText('Understood.').waitFor(WAIT);
		assert.match(JSON.stringify((provider.seen[before].body.messages ?? []).slice(-1)), /did not allow/);
		await w.assertClean();
	});

	test('a plain reload has no token any more, so the page says to open the printed address again', async () => {
		const s = await serve();
		const w = await open(s.origin);
		await w.page.goto(s.url);
		await composer(w.page).waitFor(WAIT);
		await w.page.reload();
		await w.page.getByRole('alert').waitFor(WAIT);
		assert.match(await w.page.getByRole('alert').innerText(), /open the address that mittr serve printed/i);
		assert.strictEqual(await composer(w.page).count(), 0);
		await w.assertClean([/status of 401/]);
	});

	test('the colors follow the browser\'s light or dark setting, and nothing is requested from another origin', async () => {
		const s = await serve();
		const brightness = async (scheme: 'light' | 'dark') => {
			const w = await open(s.origin, { colorScheme: scheme });
			await w.page.goto(s.url);
			await composer(w.page).waitFor(WAIT);
			const rgb = (await w.page.evaluate('getComputedStyle(document.body).backgroundColor')) as string;
			await w.assertClean();
			const [r, g, b] = (/rgb\((\d+), (\d+), (\d+)\)/.exec(rgb) ?? []).slice(1).map(Number);
			return (r + g + b) / 3;
		};
		assert.ok((await brightness('dark')) < 80, 'dark scheme: a dark background');
		assert.ok((await brightness('light')) > 200, 'light scheme: a light background');
	});
});

(policy === 'skip' ? suite.skip : suite)('The web page at the width of a sidebar (headless Chromium)', function () {
	this.timeout(60_000);
	let browser: Browser;
	let closeBrowser: (() => Promise<void>) | undefined;
	let ws: Workspace;
	let provider: Awaited<ReturnType<typeof startServer>>;
	let scenario: (request: SeenRequest, count: number) => Reply;
	let cli: LiveCli | undefined;
	const pages: WatchedPage[] = [];
	const LONG_WORD = 'unbrokenwordunbrokenword'.repeat(12);
	// A file name cannot be as long as the other long words (255 bytes at most).
	const LONG_NAME = 'unbrokenwordunbrokenword'.repeat(6);
	const WIDTHS = [320, 400];

	suiteSetup(async () => {
		if (policy === 'refuse') {
			throw new Error('MITTR_SKIP_BROWSER=1 is not allowed in CI: the browser tests must run there.');
		}
		if (!fs.existsSync(path.join(WEB_DIR, 'index.html'))) {
			throw new Error(`The web page is not built (${WEB_DIR}/index.html is missing). Run pnpm run build:ui first; pnpm test does it for you.`);
		}
		browser = await launchBrowser();
		closeBrowser = monitorBrowser(browser);
	});
	suiteTeardown(async () => {
		await closeBrowser?.();
	});
	setup(async () => {
		scenario = () => ({ text: ['Hello ', 'from the fake model'] });
		provider = await startServer((request, count) => scenario(request, count));
		ws = workspace(provider.port);
		ws.writeConfig({});
		fs.writeFileSync(path.join(ws.work, 'src', `${LONG_NAME}.ts`), `export const wide = '${LONG_WORD}'; // ${LONG_WORD}\n`);
		fs.writeFileSync(path.join(ws.work, 'src', 'a.ts'), `export const a = 1; // ${LONG_WORD}\n`);
		// A skill with a long name and a long description, to see that the / picker and the chip stay inside the window.
		const skillName = `long-${'x'.repeat(50)}`;
		fs.mkdirSync(path.join(ws.work, '.agents', 'skills', skillName), { recursive: true });
		fs.writeFileSync(path.join(ws.work, '.agents', 'skills', skillName, 'SKILL.md'), `---\nname: ${skillName}\ndescription: ${LONG_WORD} and a description that goes on and on for far more than one line of the window\n---\n\nSteps.\n`);
	});
	teardown(async function () {
		const current = this.currentTest;
		if (current?.state === 'failed') {
			console.error(await describeFailure({ test: current.fullTitle(), durationMs: current.duration, pages, serverStderr: cli?.stderr(), modelRequests: provider.seen.length }));
		}
		await Promise.all(pages.splice(0).map((p) => p.close().catch(() => undefined)));
		cli?.child.kill('SIGKILL');
		cli = undefined;
		await provider.close();
		ws.cleanup();
	});

	const open = async (width: number) => {
		const started = startCli(ws, ['serve', '--trust']);
		cli = started;
		await started.waitFor((out, err) => out.includes('\n') && err.includes('listens on this computer only'), 'the address');
		const url = new URL(started.stdout().trim());
		const watched = await watchedPage(browser, url.origin, { width });
		pages.push(watched);
		await watched.page.goto(url.href);
		await watched.page.getByLabel('Message').waitFor(WAIT);
		return watched;
	};
	/** How far the page reaches past the window sideways, and which elements stick out (for the message). */
	const overflow = async (page: Page) =>
		(await page.evaluate(`(() => {
			const width = document.documentElement.clientWidth;
			const out = [];
			for (const el of document.querySelectorAll('body *')) {
				const r = el.getBoundingClientRect();
				if (r.width > 0 && r.right > width + 1) {
					let scrolls = false;
					for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
						const o = getComputedStyle(p).overflowX;
						if ((o === 'auto' || o === 'scroll' || o === 'hidden') && p.getBoundingClientRect().right <= width + 1) { scrolls = true; break; }
					}
					if (!scrolls) out.push(el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ').join('.') : ''));
				}
			}
			return { page: document.documentElement.scrollWidth - width, width, sticking: [...new Set(out)].slice(0, 8) };
		})()`)) as { page: number; width: number; sticking: string[] };
	const assertFits = async (w: WatchedPage, what: string) => {
		const o = await overflow(w.page);
		assert.ok(o.page <= 0 && o.sticking.length === 0, `${what} at ${o.width}px: the page is ${o.page}px too wide; sticking out: ${o.sticking.join(', ')}`);
	};

	for (const width of WIDTHS) {
		test(`${width}px: the empty chat, a long streamed reply with an unbroken word and a wide code block, and the picker fit`, async () => {
			scenario = () => ({ text: [`${LONG_WORD}\n\n`, '```\n', `const x = '${LONG_WORD}';\n`, '```\n'] });
			const w = await open(width);
			await assertFits(w, 'the empty chat');
			await w.page.getByLabel('Message').fill('go');
			await w.page.getByRole('button', { name: 'Send' }).click();
			await w.page.getByRole('button', { name: 'Send' }).waitFor(WAIT);
			await w.page.getByText(/unbrokenword/).first().waitFor(WAIT);
			await assertFits(w, 'a long reply');
			await w.page.getByLabel('Message').fill('see @');
			await w.page.getByRole('listbox', { name: 'Files' }).waitFor(WAIT);
			await assertFits(w, 'the picker with long file names');
			await w.page.getByLabel('Message').fill('/');
			await w.page.getByRole('listbox', { name: 'Skills' }).waitFor(WAIT);
			await assertFits(w, 'the skill picker with a long name and description');
			await w.page.getByRole('listbox', { name: 'Skills' }).getByRole('option').first().click();
			await w.page.getByRole('group', { name: 'Chosen skill' }).waitFor(WAIT);
			await assertFits(w, 'the skill chip with a long name');
			await w.assertClean();
		});

		test(`${width}px: an approval card with a wide diff fits and its buttons can be clicked`, async () => {
			scenario = (_request, count) => (count === 0 ? { tool: { name: 'edit_file', args: { path: 'src/a.ts', search: 'a = 1', replace: `a = 2 /* ${LONG_WORD} */` } } } : { text: ['Done.'] });
			const w = await open(width);
			await w.page.getByLabel('Message').fill('change it');
			await w.page.getByRole('button', { name: 'Send' }).click();
			const card = w.page.getByRole('group', { name: 'Approval needed' });
			await card.waitFor(WAIT);
			await assertFits(w, 'the approval card');
			await card.getByRole('button', { name: 'Reject' }).click();
			await w.page.getByRole('button', { name: 'Send' }).waitFor(WAIT);
			await w.assertClean();
		});

		test(`${width}px: a skill load card with a long name and description fits and its buttons can be clicked`, async () => {
			const skillName = `long-${'x'.repeat(50)}`;
			scenario = (_request, count) => (count === 0 ? { tool: { name: 'load_skill', args: { name: skillName } } } : { text: ['Done.'] });
			const w = await open(width);
			await w.page.getByLabel('Message').fill('use it');
			await w.page.getByRole('button', { name: 'Send' }).click();
			const card = w.page.getByRole('group', { name: 'Approval needed' });
			await card.waitFor(WAIT);
			assert.match(await card.innerText(), /The assistant asks to load a skill/);
			await assertFits(w, 'the skill load card');
			await card.getByRole('button', { name: 'Reject' }).click();
			await w.page.getByRole('button', { name: 'Send' }).waitFor(WAIT);
			await w.assertClean();
		});

		test(`${width}px: the history list and the footer controls fit`, async () => {
			const w = await open(width);
			await w.page.getByLabel('Message').fill(`${LONG_WORD} a very long first message with an unbroken word`);
			await w.page.getByRole('button', { name: 'Send' }).click();
			await w.page.getByText('Hello from the fake model').waitFor(WAIT);
			await assertFits(w, 'the chat with the footer controls');
			await w.page.getByRole('button', { name: 'History' }).click();
			await w.page.getByRole('button', { name: /Delete all/ }).waitFor(WAIT);
			await assertFits(w, 'the history list');
			await w.assertClean();
		});
	}

	/** Pairs of the named controls whose boxes overlap (a box on top of another is inside the window, so `overflow` cannot see it). */
	const overlaps = async (page: Page, names: string[]) =>
		(await page.evaluate(`((names) => {
			const boxes = names.map((name) => {
				const el = [...document.querySelectorAll('button, input, select')].find((e) => e.getAttribute('aria-label') === name || (e.textContent || '').trim() === name);
				if (!el) return { name, missing: true };
				const r = el.getBoundingClientRect();
				return { name, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
			});
			const hits = [];
			for (let i = 0; i < boxes.length; i++) {
				for (let j = i + 1; j < boxes.length; j++) {
					const a = boxes[i], b = boxes[j];
					if (a.missing || b.missing) continue;
					if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hits.push(a.name + ' / ' + b.name);
				}
			}
			return { missing: boxes.filter((b) => b.missing).map((b) => b.name), hits };
		})(${JSON.stringify(names)})`)) as { missing: string[]; hits: string[] };

	for (const width of [170, 200, 260]) {
		test(`${width}px: the top bar and the message box controls do not overlap or stick out`, async () => {
			const w = await open(width);
			await assertFits(w, 'the empty chat');
			const found = await overlaps(w.page, ['Mode', 'Provider', 'Model', 'Send', 'History', 'New chat']);
			assert.deepStrictEqual(found.missing, [], `controls not found at ${width}px`);
			assert.deepStrictEqual(found.hits, [], `controls that overlap at ${width}px`);
			await w.assertClean();
		});
	}

	test('the wide layout is unchanged: at 1000px the chat is still centered with a readable width', async () => {
		const w = await open(1000);
		const box = (await w.page.evaluate(`(() => { const r = document.querySelector('.app').getBoundingClientRect(); return { left: r.left, width: r.width }; })()`)) as { left: number; width: number };
		assert.ok(box.width <= 900 && box.left > 0, `the app is ${box.width}px wide at left ${box.left}`);
		await assertFits(w, 'the wide chat');
	});
});
