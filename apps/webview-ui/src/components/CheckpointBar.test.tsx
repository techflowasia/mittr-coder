import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CheckpointBar } from './CheckpointBar';

const view = { id: 'cp-1', files: [{ path: 'src/app.ts', action: 'restore' as const }, { path: 'notes/plan.md', action: 'delete' as const }], commandRan: false };

describe('CheckpointBar', () => {
	it('names each file and what Undo does for it, in a region with an accessible name', () => {
		render(<CheckpointBar checkpoint={view} onUndo={() => undefined} />);
		const region = screen.getByRole('region', { name: 'Last changes' });
		expect(region).toHaveTextContent('The assistant changed 2 files in its last reply.');
		expect(region).toHaveTextContent('src/app.ts (restore)');
		expect(region).toHaveTextContent('notes/plan.md (delete new file)');
	});

	it('posts the id of the checkpoint it shows when Undo is pressed', async () => {
		const onUndo = vi.fn();
		render(<CheckpointBar checkpoint={view} onUndo={onUndo} />);
		await userEvent.click(screen.getByRole('button', { name: 'Undo these 2 changes' }));
		expect(onUndo).toHaveBeenCalledWith('cp-1');
	});

	it('says one file in the singular', () => {
		render(<CheckpointBar checkpoint={{ ...view, files: [view.files[0]] }} onUndo={() => undefined} />);
		expect(screen.getByRole('region')).toHaveTextContent('changed 1 file in its last reply');
		expect(screen.getByRole('button', { name: 'Undo this change' })).toBeInTheDocument();
	});

	it('says commands are not undone only when one ran', () => {
		const { rerender } = render(<CheckpointBar checkpoint={view} onUndo={() => undefined} />);
		expect(screen.queryByText(/does not reverse commands/)).not.toBeInTheDocument();
		rerender(<CheckpointBar checkpoint={{ ...view, commandRan: true }} onUndo={() => undefined} />);
		expect(screen.getByText('A command also ran; Undo does not reverse commands.')).toBeInTheDocument();
	});

	it('shows a path as text, never as markup', () => {
		render(<CheckpointBar checkpoint={{ ...view, files: [{ path: '<img src=x onerror=alert(1)>.ts', action: 'restore' }] }} onUndo={() => undefined} />);
		expect(document.querySelector('img')).toBeNull();
	});

	it('says an MCP tool ran only when it did', () => {
		const { rerender } = render(<CheckpointBar checkpoint={view} onUndo={() => undefined} />);
		expect(screen.queryByText(/MCP tool also ran/)).not.toBeInTheDocument();
		rerender(<CheckpointBar checkpoint={{ ...view, mcpRan: true }} onUndo={() => undefined} />);
		expect(screen.getByText('An MCP tool also ran; Undo does not reverse what it did.')).toBeInTheDocument();
	});
});
