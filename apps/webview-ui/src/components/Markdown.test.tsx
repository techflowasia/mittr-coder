import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Markdown } from './Markdown';

describe('Markdown', () => {
	it('renders a fenced block as a code block with a working copy button', async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
		const { container } = render(<Markdown text={'Here:\n\n```ts\nconst a = 1;\n```\n'} />);
		expect(container.querySelector('pre code')?.textContent).toContain('const a = 1;');
		await userEvent.click(screen.getByRole('button', { name: 'Copy code' }));
		expect(writeText).toHaveBeenCalledWith('const a = 1;');
		expect(await screen.findByRole('button', { name: 'Copied code' })).toBeInTheDocument();
	});

	it('wraps long code and message content without changing its text', () => {
		const longCode = 'const longName = ' + 'x'.repeat(120) + ';';
		const { container } = render(<Markdown text={'Long plain text: ' + 'y'.repeat(120) + `\n\n\`\`\`ts\n${longCode}\n\`\`\``} />);
		expect(container.querySelector('.markdown')?.textContent).toContain(longCode);
		expect(container.querySelector('pre code')?.textContent).toContain(longCode);
	});

	it('does not turn raw HTML into elements', () => {
		const { container } = render(
			<Markdown text={'<script>window.hacked = 1</script>\n\n<img src=x onerror="window.hacked = 2">\n\nok'} />
		);
		expect(container.querySelector('script')).toBeNull();
		expect(container.querySelector('img')).toBeNull();
		expect(container.querySelector('[onerror]')).toBeNull();
		expect((window as unknown as { hacked?: number }).hacked).toBeUndefined();
		expect(container.textContent).toContain('ok');
	});

	it('does not create javascript: links', () => {
		const { container } = render(<Markdown text="[click](javascript:alert(1))" />);
		const href = container.querySelector('a')?.getAttribute('href') ?? '';
		expect(href.startsWith('javascript:')).toBe(false);
	});
});
