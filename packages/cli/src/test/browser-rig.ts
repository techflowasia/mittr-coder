import { execFileSync } from 'child_process';
import { existsSync } from 'fs';
import * as os from 'os';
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

/** Replaces server tokens (base64url after `token=`, in an address fragment, a query or free text) so a report never holds one. */
export function redactTokens(text: string): string {
	return text.replace(/token=[A-Za-z0-9_-]+/g, 'token=[redacted]');
}

/** Whether the macOS screen is locked; undefined elsewhere or when it cannot be read. */
function screenLocked(): boolean | undefined {
	if (process.platform !== 'darwin') {
		return undefined;
	}
	try {
		const out = execFileSync('ioreg', ['-n', 'Root', '-d1', '-a'], { encoding: 'utf8', timeout: 2_000 });
		const match = /<key>CGSSessionScreenIsLocked<\/key>\s*<(true|false)\/>/.exec(out);
		return match ? match[1] === 'true' : false;
	} catch {
		return undefined;
	}
}

const PAGE_STATE_TIMEOUT_MS = 2_000;

export interface FailureFacts {
	test: string;
	durationMs?: number;
	pages: WatchedPage[];
	/** What the server printed on standard error, if a server was started. */
	serverStderr?: string;
	/** How many requests the fake model received. */
	modelRequests: number;
}

/**
 * A short, token-free description of the machine and the pages at the moment a browser test failed, so an
 * intermittent failure can be told apart from a slow or sleeping machine without running it again.
 */
export async function describeFailure(facts: FailureFacts): Promise<string> {
	const lines = [
		`Browser test failed: ${facts.test}${facts.durationMs === undefined ? '' : ` after ${facts.durationMs} ms`}`,
		`machine: ${platform}, load ${os.loadavg().map((n) => n.toFixed(1)).join(' ')}, ${os.cpus().length} CPUs, free ${Math.round(os.freemem() / 2 ** 20)} MiB, screen locked: ${screenLocked() ?? 'unknown'}`,
		`fake model requests: ${facts.modelRequests}`,
	];
	for (const [index, watched] of facts.pages.entries()) {
		let state = 'closed';
		if (!watched.page.isClosed()) {
			const viewport = watched.page.viewportSize();
			// A frozen page never answers, and `evaluate` has no timeout of its own: give up after a moment.
			let timer: NodeJS.Timeout | undefined;
			const page = (await Promise.race([
				watched.page
					.evaluate(`({ ready: document.readyState, visible: document.visibilityState, focus: document.hasFocus(), width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth })`)
					.catch((error: Error) => ({ unavailable: error.message.split('\n')[0] })),
				new Promise((resolve) => {
					timer = setTimeout(() => resolve({ unavailable: `no answer within ${PAGE_STATE_TIMEOUT_MS} ms` }), PAGE_STATE_TIMEOUT_MS);
				}),
			]).finally(() => clearTimeout(timer))) as Record<string, unknown>;
			state = `url ${watched.page.url()}, viewport ${viewport ? `${viewport.width}x${viewport.height}` : 'default'}, ${JSON.stringify(page)}`;
		}
		lines.push(`page ${index + 1}: ${state}`);
		lines.push(`  api calls (${watched.api.length}): ${watched.api.slice(-10).join(' ')}`);
		lines.push(`  errors: ${JSON.stringify(watched.errors.slice(-5))}; outside requests: ${watched.outside.length}`);
	}
	if (facts.serverStderr !== undefined) {
		lines.push(`server stderr (last lines): ${JSON.stringify(facts.serverStderr.trim().split('\n').slice(-5))}`);
	}
	return redactTokens(lines.join('\n'));
}

/**
 * Prints the failure report for a failed test, if it failed. Never throws, so the caller's cleanup (closing pages,
 * stopping the server) always runs after it.
 */
export async function reportIfFailed(test: { state?: string; fullTitle(): string; duration?: number } | undefined, facts: () => Omit<FailureFacts, 'test' | 'durationMs'>, print: (text: string) => void = console.error): Promise<void> {
	if (test?.state !== 'failed') {
		return;
	}
	try {
		print(await describeFailure({ test: test.fullTitle(), durationMs: test.duration, ...facts() }));
	} catch (error) {
		print(redactTokens(`Browser test failed: ${test.fullTitle()} (the failure report could not be made: ${(error as Error).message.split('\n')[0]})`));
	}
}
