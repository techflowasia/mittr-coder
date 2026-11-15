import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HistoryView } from '@mittr/protocol';
import { HistoryList } from './HistoryList';

const view = (over: Partial<HistoryView> = {}): HistoryView => ({
	enabled: true,
	entries: [
		{ id: 'c2', title: 'Fix the failing test', updatedAt: Date.UTC(2026, 10, 15, 9, 30), messages: 6 },
		{ id: 'c1', title: 'Explain the parser', updatedAt: Date.UTC(2026, 10, 14, 8, 0), messages: 1 },
	],
	...over,
});

function setup(v: HistoryView, running = false) {
	const handlers = { onBack: vi.fn(), onOpen: vi.fn(), onDelete: vi.fn(), onDeleteAll: vi.fn() };
	const result = render(<HistoryList view={v} running={running} {...handlers} />);
	return { ...handlers, ...result };
}

describe('HistoryList', () => {
	it('lists the saved conversations with title, time, and message count, in the order the host gave', () => {
		setup(view());
		const region = screen.getByRole('region', { name: 'Saved conversations' });
		const items = within(region).getAllByRole('listitem');
		expect(items).toHaveLength(2);
		expect(items[0]).toHaveTextContent('Fix the failing test');
		expect(items[0]).toHaveTextContent('6 messages');
		expect(items[1]).toHaveTextContent('1 message');
		expect(items[1]).not.toHaveTextContent('1 messages');
		expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe('2026-11-15T09:30:00.000Z');
	});

	it('opening posts once with the id', async () => {
		const { onOpen, onDelete } = setup(view());
		await userEvent.click(screen.getByRole('button', { name: 'Open: Explain the parser' }));
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(onOpen).toHaveBeenCalledWith('c1');
		expect(onDelete).not.toHaveBeenCalled();
	});

	it('deleting one posts once with the id and opens nothing', async () => {
		const { onOpen, onDelete } = setup(view());
		await userEvent.click(screen.getByRole('button', { name: 'Delete: Fix the failing test' }));
		expect(onDelete).toHaveBeenCalledTimes(1);
		expect(onDelete).toHaveBeenCalledWith('c2');
		expect(onOpen).not.toHaveBeenCalled();
	});

	it('"Delete all" asks again first, and only the confirmation posts', async () => {
		const { onDeleteAll } = setup(view());
		await userEvent.click(screen.getByRole('button', { name: 'Delete all' }));
		expect(onDeleteAll).not.toHaveBeenCalled();
		expect(screen.getByText('Delete all saved conversations of this workspace?')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Yes, delete all' }));
		expect(onDeleteAll).toHaveBeenCalledTimes(1);
		expect(screen.getByRole('button', { name: 'Delete all' })).toBeInTheDocument();
	});

	it('cancelling the confirmation deletes nothing and puts the plain button back', async () => {
		const { onDeleteAll } = setup(view());
		await userEvent.click(screen.getByRole('button', { name: 'Delete all' }));
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onDeleteAll).not.toHaveBeenCalled();
		expect(screen.queryByText(/Delete all saved conversations/)).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Delete all' })).toBeInTheDocument();
	});

	it('says that nothing is saved yet', () => {
		setup(view({ entries: [] }));
		expect(screen.getByText('No conversation is saved yet.')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Delete all' })).not.toBeInTheDocument();
	});

	it('says that saving is off, and how to turn it on', () => {
		setup(view({ enabled: false, entries: [] }));
		expect(screen.getByText(/Saving is off for this workspace/)).toHaveTextContent('mittrCoder.history.enabled');
		expect(screen.getByText(/Saving is off for this workspace/)).toHaveTextContent('open a folder');
		expect(screen.getByText(/Saving is off for this workspace/)).toHaveTextContent('trust the workspace');
	});

	it('shows the reason an open or delete did not work', () => {
		setup(view({ error: 'Could not open that conversation: the file is not valid.' }));
		expect(screen.getByRole('alert')).toHaveTextContent('Could not open that conversation: the file is not valid.');
	});

	it('Back posts once', async () => {
		const { onBack } = setup(view());
		await userEvent.click(screen.getByRole('button', { name: 'Back' }));
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it('while a reply runs nothing can be opened or deleted, and the list says why; Back still works', async () => {
		const { onOpen, onDelete, onBack } = setup(view(), true);
		expect(screen.getByText(/A reply is running/)).toBeInTheDocument();
		for (const name of ['Open: Fix the failing test', 'Delete: Fix the failing test', 'Delete all']) {
			expect(screen.getByRole('button', { name })).toBeDisabled();
		}
		await userEvent.click(screen.getByRole('button', { name: 'Open: Fix the failing test' }));
		expect(onOpen).not.toHaveBeenCalled();
		expect(onDelete).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole('button', { name: 'Back' }));
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it('text that looks like markup in a title is shown as text', () => {
		const html = '<img src=x onerror="alert(1)"> **bold**';
		const { container } = setup(view({ entries: [{ id: 'x', title: html, updatedAt: 1, messages: 2 }] }));
		expect(screen.getByRole('button', { name: `Open: ${html}` })).toBeInTheDocument();
		expect(container.querySelector('img, b')).toBeNull();
	});

	it('the buttons can be reached and pressed from the keyboard', async () => {
		const { onOpen } = setup(view());
		await userEvent.tab();
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Open: Fix the failing test' })).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		expect(onOpen).toHaveBeenCalledWith('c2');
	});
});
