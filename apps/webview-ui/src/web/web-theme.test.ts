import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
const used = (css: string) => new Set([...css.matchAll(/var\((--vscode-[A-Za-z0-9-]+)/g)].map((m) => m[1]));
const defined = (css: string) => new Set([...css.matchAll(/^\s*(--vscode-[A-Za-z0-9-]+)\s*:/gm)].map((m) => m[1]));

describe('the web theme', () => {
	const theme = read('web-theme.css');
	const [light, dark = ''] = theme.split('@media (prefers-color-scheme: dark)');

	it('defines every editor variable the app and the web styles use', () => {
		const all = defined(theme);
		for (const name of [...used(read('../styles.css')), ...used(read('./web.css'))]) {
			expect(all.has(name), `${name} is used but not defined`).toBe(true);
		}
	});

	it('has a dark set that redefines the colors, and neither set loads anything remote', () => {
		const colors = [...defined(light)].filter((n) => !/font/.test(n));
		const darkNames = defined(dark);
		const missing = colors.filter((n) => !darkNames.has(n));
		// a few are the same in both schemes (button text, badge text)
		expect(missing.length).toBeLessThan(colors.length / 3);
		expect(darkNames.has('--vscode-editor-background')).toBe(true);
		expect(theme).not.toMatch(/url\(|@import|https?:/);
	});
});
