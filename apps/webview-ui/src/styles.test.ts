import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');

describe('styles', () => {
	it('use the editor theme variables for colors', () => {
		expect(css).toContain('var(--vscode-editor-background)');
		expect(css).toContain('var(--vscode-editor-foreground)');
		expect(css).toContain('var(--vscode-font-family)');
	});

	it('load nothing remote', () => {
		expect(css).not.toMatch(/https?:\/\//);
		expect(css).not.toMatch(/@import/);
		expect(css).not.toMatch(/url\(/);
	});
});
