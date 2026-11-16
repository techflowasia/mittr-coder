import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MentionChips } from './MentionChips';

describe('MentionChips', () => {
	it('shows each mentioned file as a chip with a remove button', () => {
		render(<MentionChips paths={['src/app.ts', 'docs/readme.md']} onRemove={vi.fn()} />);
		const group = screen.getByRole('group', { name: 'Mentioned files' });
		expect(group).toHaveTextContent('@src/app.ts');
		expect(group).toHaveTextContent('@docs/readme.md');
		expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Remove mention src/app.ts', 'Remove mention docs/readme.md']);
	});

	it('remove posts once with the path', async () => {
		const onRemove = vi.fn();
		render(<MentionChips paths={['src/app.ts']} onRemove={onRemove} />);
		await userEvent.click(screen.getByRole('button', { name: 'Remove mention src/app.ts' }));
		expect(onRemove).toHaveBeenCalledTimes(1);
		expect(onRemove).toHaveBeenCalledWith('src/app.ts');
	});

	it('shows nothing when no file is mentioned', () => {
		const { container } = render(<MentionChips paths={[]} onRemove={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows a path with markup in it as text', () => {
		const { container } = render(<MentionChips paths={['<img src=x onerror=alert(1)>.ts']} onRemove={vi.fn()} />);
		expect(container.querySelector('img')).toBeNull();
		expect(screen.getByText(/<img src=x/)).toBeInTheDocument();
	});
});
