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

	it('a pinned chip is outlined in the theme\'s colour and, like every chip, wraps instead of widening the page', () => {
		const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf('}', css.indexOf(`${selector} {`)));
		expect(rule('.chip.pinned')).toContain('var(--vscode-focusBorder)');
		expect(rule('.chip')).toContain('max-width: 100%');
		expect(rule('.chip-label')).toContain('overflow-wrap: anywhere');
	});

	it('load nothing remote', () => {
		expect(css).not.toMatch(/https?:\/\//);
		expect(css).not.toMatch(/@import/);
		expect(css).not.toMatch(/url\(/);
	});

	it('lets the chat use its available width while bounding the conversation measure', () => {
		expect(css).toContain('width: 100%;');
		expect(css).toContain('min-width: 0;');
		expect(css).toContain('--chat-content-measure: 760px;');
		expect(css).toContain('width: min(100%, var(--chat-content-measure));');
		expect(css).toContain('overflow-x: hidden;');
	});

	it('uses a theme-aware gradient composer outline with a thicker focus border and an embedded action row', () => {
		expect(css).toContain('linear-gradient(90deg, var(--vscode-textLink-foreground');
		expect(css).toContain('.composer-box:focus-within');
		expect(css).toContain('border: 2px solid transparent;');
		expect(css).toContain('outline: 1px solid var(--vscode-focusBorder');
		expect(css).toContain('.composer-controls');
	});

	it('uses restrained transcript cards and focus-visible action affordances', () => {
		expect(css).toContain('background: var(--vscode-editorWidget-background, var(--vscode-textCodeBlock-background));');
		expect(css).toContain('button:focus-visible');
		expect(css).toContain('overflow-wrap: anywhere;');
	});

	it('adapts header, transcript and composer controls at the narrow supported width', () => {
		const narrow = css.slice(css.indexOf('@media (max-width: 360px)'));
		expect(narrow).toContain('.topbar');
		expect(narrow).toContain('.messages');
		expect(narrow).toContain('.footer');
		expect(narrow).toContain('.composer-controls');
		expect(narrow).toContain('padding-inline: 10px;');
	});

	it('wraps the top bar, the message box controls and the setting rows instead of overlapping at the narrowest sidebar', () => {
		const rule = (selector: string): string => {
			// A top-level rule starts at the beginning of a line; the same selector inside a media block is indented.
			const at = css.lastIndexOf(`\n${selector} {`);
			expect(at, `${selector} has a rule`).toBeGreaterThan(-1);
			return css.slice(at, css.indexOf('}', at));
		};
		expect(rule('.topbar')).toContain('flex-wrap: wrap;');
		expect(rule('.composer-controls')).toContain('flex-wrap: wrap;');
		expect(rule('.composer-controls .model-controls')).toContain('flex-wrap: wrap;');
		expect(rule('.model-controls')).toContain('min-inline-size: 0;');
		expect(rule('.setting-line')).toContain('flex-wrap: wrap;');
		expect(rule('.setting-line > *')).toContain('max-width: 100%;');
		expect(rule('.setting-row .model-controls')).toContain('border: 0;');
		expect(rule('.setting-row .model-controls .top-dropdown,\n.setting-row .model-controls .model-picker-label')).toContain('flex: 1 1 100%;');
	});

	it('keeps keyboard focus visible and uses theme tokens rather than fixed theme colors', () => {
		expect(css).toContain('button:focus-visible');
		expect(css).toContain('var(--vscode-focusBorder)');
		expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\\b/);
	});
});

describe('tool card styles', () => {
	it('style tool cards and notices with theme variables only', () => {
		const block = css.slice(css.indexOf('.item.tool {'), css.indexOf('\n.thinking {'));
		expect(block.length).toBeGreaterThan(200);
		expect(block).toContain('var(--vscode-');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('diff styles', () => {
	it('style the change in the approval card with theme variables only, with a size limit so a long diff scrolls', () => {
		const block = css.slice(css.indexOf('.item.pending .diff {'), css.indexOf('.item.pending .actions {'));
		expect(block).toContain('.item.pending .diff-line.add {');
		expect(block).toContain('.item.pending .diff-line.remove {');
		expect(block).toContain('max-height');
		expect(block).toContain('overflow: auto');
		expect(block).toContain('var(--vscode-diffEditor-insertedLineBackground');
		expect(block).toContain('var(--vscode-diffEditor-removedLineBackground');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('mention styles', () => {
	it('style the picker with theme variables only, as a box that scrolls above the message box', () => {
		const block = css.slice(css.indexOf('.mention-picker {'), css.indexOf('.mention-option {'));
		expect(block).toContain('overflow-y: auto');
		expect(block).toContain('bottom: calc(100% + 4px)');
		expect(block).toContain('var(--vscode-');
		expect(css).toContain('.mention-option.active {');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('skill picker styles', () => {
	it('cut a description to one line with an ellipsis and use theme variables only', () => {
		const block = css.slice(css.indexOf('.skill-name {'), css.indexOf('.item.pending .command {'));
		expect(block).toContain('.skill-description {');
		expect(block).toContain('text-overflow: ellipsis');
		expect(block).toContain('white-space: nowrap');
		expect(block).toContain('overflow: hidden');
		expect(block).toContain('var(--vscode-');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('secondary surface styles', () => {
	it('keeps setup and account content flexible and gives approval/history controls a visible focus outline', () => {
		expect(css).toContain('.banner {');
		expect(css).toContain('flex-wrap: wrap;');
		expect(css).toContain('.account {');
		expect(css).toContain('.item.pending.approval {');
		expect(css).toContain('.item.pending.question {');
		expect(css).toContain('.history-item button:focus-visible');
		expect(css).toContain('var(--vscode-focusBorder)');
		expect(css).toContain('var(--vscode-editorWarning-foreground');
	});
});

describe('history styles', () => {
	it('style the list with theme variables only', () => {
		const block = css.slice(css.indexOf('.topbar-actions {'), css.indexOf('.item.pending .command {'));
		expect(block).toContain('.history-items {');
		expect(block).toContain('.history-error {');
		expect(block).toContain('var(--vscode-');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('auto-approve styles', () => {
	it('style the bar and the mark with theme variables only, and tell paused from on by more than colour (the words change)', () => {
		const block = css.slice(css.indexOf('.auto-approve {'), css.indexOf('.item.pending .command {'));
		expect(block).toContain('.auto-approve.paused {');
		expect(block).toContain('.item.tool .tool-auto {');
		expect(block).toContain('var(--vscode-');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('command styles', () => {
	it('style the command block with theme variables only, in a scrolling block that keeps spacing', () => {
		const block = css.slice(css.indexOf('.item.pending .command {'), css.indexOf('.item.pending .diff {'));
		expect(block.length).toBeGreaterThan(100);
		expect(block).toContain('white-space: pre');
		expect(block).toContain('max-height');
		expect(block).toContain('overflow: auto');
		expect(block).toContain('var(--vscode-editor-font-family)');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('request card styles', () => {
	it('style the pending card, the waiting and declined states, and the disabled box with theme variables only', () => {
		const block = css.slice(css.indexOf('.item.tool.waiting {'), css.indexOf('\n.thinking {'));
		expect(block).toContain('.item.pending {');
		expect(block).toContain('.item.tool.declined {');
		expect(block).toContain('.composer textarea:disabled');
		expect(block).toContain('var(--vscode-');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('mode picker styles', () => {
	it('uses theme variables and gives custom dropdowns full-composer popup width', () => {
		const block = css.slice(css.indexOf('.top-dropdown-list {'), css.indexOf('.mention-picker {'));
		expect(block).toContain('var(--vscode-');
		expect(block).toContain('width: 100%');
		expect(block).toContain('bottom: calc(100% + 6px)');
		expect(block).toContain('.mode-picker .top-dropdown-list');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\\b/);
	});
});

describe('checkpoint bar styles', () => {
	it('uses theme variables only', () => {
		const block = css.slice(css.indexOf('.checkpoint {'), css.indexOf('.item.tool .tool-auto {'));
		expect(block.length).toBeGreaterThan(200);
		expect(block).toContain('var(--vscode-');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});

describe('sub-agent card styles', () => {
	it('indents a child card and uses theme variables only', () => {
		const block = css.slice(css.indexOf('.item.tool.child {'), css.indexOf('.item.tool .tool-line {'));
		expect(block).toContain('margin-left');
		expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(block).not.toMatch(/rgba?\(/);
	});
});
