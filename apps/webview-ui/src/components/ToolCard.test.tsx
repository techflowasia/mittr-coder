import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TranscriptItem } from '@mittr/protocol';
import { MessageList } from './MessageList';
import { Notice, ToolCard } from './ToolCard';

describe('ToolCard', () => {
	it.each([
		['running', 'Running…'],
		['waiting', 'Waiting for you'],
		['done', 'Done'],
		['failed', 'Failed'],
		['refused', 'Refused'],
		['declined', 'Declined'],
		['cancelled', 'Cancelled'],
	] as const)('shows the summary and says %s in words, not only in color', (state, label) => {
		render(<ToolCard summary="Read src/app.ts" state={state} />);
		expect(screen.getByText('Read src/app.ts')).toBeInTheDocument();
		expect(screen.getByText(label)).toBeInTheDocument();
		expect(screen.getByRole('group', { name: 'Tool: Read src/app.ts' })).toHaveClass(state);
	});

	it('says "Approved automatically" next to the state of a call the settings approved, and not otherwise', () => {
		const { unmount } = render(<ToolCard summary="Edit src/app.ts" state="done" auto />);
		expect(screen.getByText(/Approved automatically/)).toBeInTheDocument();
		expect(screen.getByText('Done')).toBeInTheDocument();
		unmount();
		render(<ToolCard summary="Edit src/app.ts" state="done" />);
		expect(screen.queryByText(/Approved automatically/)).not.toBeInTheDocument();
	});

	it('a list of items marks only the cards the host marked', () => {
		const items: TranscriptItem[] = [
			{ kind: 'tool', id: 'a', name: 'edit_file', summary: 'Edit a.ts', state: 'done', auto: true },
			{ kind: 'tool', id: 'b', name: 'edit_file', summary: 'Edit b.ts', state: 'done' },
		];
		render(<MessageList items={items} running={false} />);
		expect(screen.getAllByText(/Approved automatically/)).toHaveLength(1);
		expect(screen.getByRole('group', { name: 'Tool: Edit a.ts' })).toHaveTextContent('Approved automatically');
		expect(screen.getByRole('group', { name: 'Tool: Edit b.ts' })).not.toHaveTextContent('Approved automatically');
	});

	it('shows the reason for a failed call', () => {
		render(<ToolCard summary="Read nope.ts" state="failed" detail="Not found: nope.ts" />);
		expect(screen.getByText('Not found: nope.ts')).toBeInTheDocument();
	});

	it('shows the reason for a refused call', () => {
		render(<ToolCard summary="Read .env" state="refused" detail=".env is excluded because it may contain secrets, so it cannot be read." />);
		expect(screen.getByText(/excluded because it may contain secrets/)).toBeInTheDocument();
	});

	it('shows the reason for a call the user declined', () => {
		render(<ToolCard summary="Read .env" state="declined" detail="The user did not allow this: Read .env." />);
		expect(screen.getByText('The user did not allow this: Read .env.')).toBeInTheDocument();
	});

	it('never shows a detail for a call that is done, running, waiting, or cancelled', () => {
		for (const state of ['done', 'running', 'waiting', 'cancelled'] as const) {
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

describe('MessageList with a pending request', () => {
	const items: TranscriptItem[] = [
		{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Show .env' } },
		{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read .env', state: 'waiting' },
	];
	const pending = { kind: 'approval' as const, id: 'r1', callId: 'c1', title: 'Read .env', path: '.env' };

	it('shows the request card after the conversation, and the waiting card above it', () => {
		const { container } = render(<MessageList items={items} running pending={pending} />);
		const order = Array.from(container.querySelectorAll('.item')).map((el) => (el.classList.contains('pending') ? 'pending' : el.classList.contains('tool') ? 'tool' : 'message'));
		expect(order).toEqual(['message', 'tool', 'pending']);
		expect(screen.getByText('Waiting for you')).toBeInTheDocument();
	});

	it('shows no request card, and the thinking mark while running, when nothing is pending', () => {
		const { container } = render(<MessageList items={items} running />);
		expect(container.querySelector('.pending')).toBeNull();
		expect(container.querySelector('.thinking')).not.toBeNull();
	});

	it('hides the thinking mark while a request waits', () => {
		const { container } = render(<MessageList items={items} running pending={pending} />);
		expect(container.querySelector('.thinking')).toBeNull();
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

describe('sub-agent cards', () => {
	it('a child card is indented, named as a sub-agent step for assistive technology, and says its state in words', () => {
		render(<ToolCard summary="Read src/a.ts" state="running" child />);
		const card = screen.getByRole('group', { name: 'Sub-agent step: Read src/a.ts' });
		expect(card).toHaveClass('child');
		expect(screen.getByText('Running…')).toBeInTheDocument();
	});

	it('a card of the assistant is not marked as a child', () => {
		render(<ToolCard summary="Read src/a.ts" state="done" />);
		expect(screen.getByRole('group', { name: 'Tool: Read src/a.ts' })).not.toHaveClass('child');
	});

	it('the list shows the cards of a sub-agent in order under the delegation, and nothing else of the sub-agent', () => {
		const items: TranscriptItem[] = [
			{ kind: 'tool', id: 'd1', name: 'delegate', summary: 'Sub-agent: find the retry limit', state: 'running' },
			{ kind: 'tool', id: 'c2', name: 'read_file', summary: 'Read src/a.ts', state: 'done', parentCallId: 'd1' },
			{ kind: 'tool', id: 'c3', name: 'search_files', summary: 'Search "retries"', state: 'running', parentCallId: 'd1' },
		];
		render(<MessageList items={items} running />);
		const groups = screen.getAllByRole('group');
		expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual([
			'Tool: Sub-agent: find the retry limit',
			'Sub-agent step: Read src/a.ts',
			'Sub-agent step: Search "retries"',
		]);
		expect(groups[1]).toHaveClass('child');
		expect(groups[0]).not.toHaveClass('child');
	});
});
