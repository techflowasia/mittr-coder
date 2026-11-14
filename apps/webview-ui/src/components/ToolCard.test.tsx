import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TranscriptItem } from '@mittr/protocol';
import { MessageList } from './MessageList';
import { Notice, ToolCard } from './ToolCard';

describe('ToolCard', () => {
	it.each([
		['running', 'Running…'],
		['done', 'Done'],
		['failed', 'Failed'],
		['refused', 'Refused'],
		['cancelled', 'Cancelled'],
	] as const)('shows the summary and says %s in words, not only in color', (state, label) => {
		render(<ToolCard summary="Read src/app.ts" state={state} />);
		expect(screen.getByText('Read src/app.ts')).toBeInTheDocument();
		expect(screen.getByText(label)).toBeInTheDocument();
		expect(screen.getByRole('group', { name: 'Tool: Read src/app.ts' })).toHaveClass(state);
	});

	it('shows the reason for a failed call', () => {
		render(<ToolCard summary="Read nope.ts" state="failed" detail="Not found: nope.ts" />);
		expect(screen.getByText('Not found: nope.ts')).toBeInTheDocument();
	});

	it('shows the reason for a refused call', () => {
		render(<ToolCard summary="Read .env" state="refused" detail=".env is excluded because it may contain secrets, so it cannot be read." />);
		expect(screen.getByText(/excluded because it may contain secrets/)).toBeInTheDocument();
	});

	it('never shows a detail for a call that is done, running, or cancelled', () => {
		for (const state of ['done', 'running', 'cancelled'] as const) {
			const { container, unmount } = render(<ToolCard summary="Read a.ts" state={state} detail="FILE TEXT SHOULD NOT APPEAR" />);
			expect(container.textContent).not.toContain('FILE TEXT');
			unmount();
		}
	});
});

describe('Notice', () => {
	it('shows neutral text as a status, not an alert', () => {
		render(<Notice text="Stopped at the step limit." />);
		const notice = screen.getByRole('status');
		expect(notice).toHaveTextContent('Stopped at the step limit.');
		expect(notice).toHaveClass('notice');
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});
});

describe('MessageList with tool activity', () => {
	const items: TranscriptItem[] = [
		{ kind: 'message', message: { id: 'u1', role: 'user', content: 'What does it do?' } },
		{ kind: 'message', message: { id: 'a1', role: 'assistant', content: 'Let me look' } },
		{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read src/app.ts', state: 'done' },
		{ kind: 'tool', id: 'c2', name: 'read_file', summary: 'Read .env', state: 'refused', detail: 'excluded' },
		{ kind: 'message', message: { id: 'a2', role: 'assistant', content: 'It exports answer.' } },
		{ kind: 'notice', id: 'n1', text: 'The assistant stopped after 25 steps.' },
	];

	it('renders cards between the assistant messages, in order, and the notice at the end', () => {
		const { container } = render(<MessageList items={items} running={false} />);
		const order = Array.from(container.querySelectorAll('.item')).map((el) => (el.classList.contains('tool') ? 'tool' : el.classList.contains('notice') ? 'notice' : el.classList.contains('user') ? 'user' : 'assistant'));
		expect(order).toEqual(['user', 'assistant', 'tool', 'tool', 'assistant', 'notice']);
	});

	it('shows no file text, only summaries and reasons', () => {
		const { container } = render(<MessageList items={items} running={false} />);
		expect(container.textContent).toContain('Read src/app.ts');
		expect(container.textContent).toContain('excluded');
	});

	it('does not render an error for a notice', () => {
		render(<MessageList items={items} running={false} />);
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});
});
