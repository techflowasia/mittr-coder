import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Chips } from './Chips';

const file = { kind: 'file' as const, path: 'src/app.ts', truncated: false, enabled: true };
const selection = { kind: 'selection' as const, path: 'src/app.ts', startLine: 10, endLine: 20, truncated: false, enabled: true };

describe('Chips', () => {
	it('renders nothing when there is nothing to offer', () => {
		const { container } = render(<Chips chips={[]} onToggle={() => undefined} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows a file chip and a selection chip with its line range', () => {
		render(<Chips chips={[file, selection]} onToggle={() => undefined} />);
		expect(screen.getByText('src/app.ts')).toBeInTheDocument();
		expect(screen.getByText('Selection src/app.ts:10-20')).toBeInTheDocument();
	});

	it('flags a truncated chip', () => {
		render(<Chips chips={[{ ...file, truncated: true }]} onToggle={() => undefined} />);
		expect(screen.getByText(/\(truncated\)/)).toBeInTheDocument();
	});

	it('removing the file chip posts set_attachments with the file off and the selection unchanged', async () => {
		const onToggle = vi.fn();
		render(<Chips chips={[file, selection]} onToggle={onToggle} />);
		await userEvent.click(screen.getByRole('button', { name: /Remove file/ }));
		expect(onToggle).toHaveBeenCalledWith(false, true);
	});

	it('a removed chip can be added back', async () => {
		const onToggle = vi.fn();
		render(<Chips chips={[{ ...file, enabled: false }]} onToggle={onToggle} />);
		await userEvent.click(screen.getByRole('button', { name: /Add file/ }));
		expect(onToggle).toHaveBeenCalledWith(true, true);
	});

	it('explains why no chip is offered', () => {
		render(<Chips chips={[]} notice=".env is excluded because it may contain secrets." onToggle={() => undefined} />);
		expect(screen.getByText(/\.env is excluded/)).toBeInTheDocument();
	});
});
