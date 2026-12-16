import { existsSync } from 'fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';

export type BrowserPolicy = 'run' | 'skip' | 'refuse';

/** Whether the browser tests run: they do, unless skipping was asked for, which CI refuses. */
export function browserPolicy(env: NodeJS.ProcessEnv): BrowserPolicy {
	if (env.MITTR_SKIP_BROWSER !== '1') {
		return 'run';
	}
	return env.CI ? 'refuse' : 'skip';
}

const install = 'pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium';
const platform = `${process.platform}/${process.arch}, Node ${process.version}`;

/** Never substitute a system browser or expose raw launch logs in CI. */
export async function launchBrowser(engine: Pick<typeof chromium, 'launch' | 'executablePath'> = chromium): Promise<Browser> {
	if (!existsSync(engine.executablePath())) {
		throw new Error(`Managed Chromium missing (${platform}). Run ${install}. For local tests only, MITTR_SKIP_BROWSER=1 skips browser checks.`);
	}
	try {
		return await engine.launch({ channel: 'chromium', headless: true });
	} catch {
		throw new Error(`Managed Chromium launch failed (${platform}). Check system libraries and permissions, run ${install} and inspect DEBUG=pw:browser locally.`);
	}
}

/** Report a late disconnect in a separate Mocha hook, preserving any test failure. */
export function monitorBrowser(browser: Pick<Browser, 'version' | 'isConnected' | 'close'> & {
	once(event: 'disconnected', listener: () => void): void;
}): () => Promise<void> {
	const version = browser.version();
	let closing = false;
	let disconnected = false;
	browser.once('disconnected', () => {
		disconnected = !closing;
	});
	return async () => {
		if (disconnected || !browser.isConnected()) {
			throw new Error(`Chromium ${version} disconnected before teardown (${platform}). Inspect DEBUG=pw:browser locally.`);
		}
		closing = true;
		await browser.close();
	};
}

export interface WatchedPage {
	page: Page;
	context: BrowserContext;
	/** Console errors and uncaught page errors. */
	errors: string[];
	/** Requests to anything but the server's own address (all of them are blocked). */
	outside: string[];
	/** Calls the page made to the server's API, by path. */
	api: string[];
	/** Content-policy violations the browser reported. */
	violations(): Promise<string[]>;
	/** Fails if anything above is not empty, except console errors that match `expected` (a refusal is a 401, which the browser logs). */
	assertClean(expected?: RegExp[]): Promise<void>;
	close(): Promise<void>;
}

/** A page in its own context (own storage), that blocks and records any request outside `origin`. */
export async function watchedPage(browser: Browser, origin: string, options: { colorScheme?: 'light' | 'dark'; width?: number; height?: number } = {}): Promise<WatchedPage> {
	const context = await browser.newContext({
		...(options.colorScheme ? { colorScheme: options.colorScheme } : {}),
		...(options.width ? { viewport: { width: options.width, height: options.height ?? 700 } } : {}),
	});
	const errors: string[] = [];
	const outside: string[] = [];
	const api: string[] = [];
	await context.route('**/*', (route) => {
		const url = route.request().url();
		if (url.startsWith(`${origin}/`) || url === origin) {
			if (new URL(url).pathname.startsWith('/api/')) {
				api.push(new URL(url).pathname);
			}
			return route.continue();
		}
		outside.push(url);
		return route.abort();
	});
	const page = await context.newPage();
	page.on('console', (message) => {
		if (message.type() === 'error') {
			errors.push(`console: ${message.text()}`);
		}
	});
	page.on('pageerror', (error) => errors.push(`page error: ${error.message}`));
	await page.addInitScript(`document.addEventListener('securitypolicyviolation', (e) => { (window.__violations = window.__violations || []).push(e.violatedDirective + ' ' + e.blockedURI); });`);
	const watched: WatchedPage = {
		page,
		context,
		errors,
		outside,
		api,
		violations: async () => ((await page.evaluate('window.__violations || []')) as string[]) ?? [],
		async assertClean(expected = []) {
			const violations = await watched.violations();
			const unexpected = errors.filter((e) => !expected.some((pattern) => pattern.test(e)));
			if (unexpected.length + outside.length + violations.length > 0) {
				throw new Error(`The page was not clean.\nerrors: ${JSON.stringify(unexpected)}\noutside requests: ${JSON.stringify(outside)}\npolicy violations: ${JSON.stringify(violations)}`);
			}
		},
		close: () => context.close(),
	};
	return watched;
}
