import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AutoApproveState } from '@mittr/protocol';
import { AutoApproveBar } from './AutoApproveBar';

function setup(state: AutoApproveState) {
	const onPause = vi.fn();
	const view = render(<AutoApproveBar state={state} onPause={onPause} />);
	return { onPause, ...view };
}

describe('AutoApproveBar', () => {
	it('says which kinds are approved without asking, and offers "Ask me every time"', () => {
		setup({ kinds: ['edit_file', 'commands'], paused: false });
		expect(screen.getByRole('region', { name: 'Auto-approve' })).toBeInTheDocument();
		expect(screen.getByText('Auto-approve is on: edits to files and listed commands are approved without asking.')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Ask me every time' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Resume auto-approve' })).not.toBeInTheDocument();
	});

	it.each([
		[['edit_file'], 'edits to files'],
		[['create_file'], 'new files'],
		[['commands'], 'listed commands'],
		[['edit_file', 'create_file', 'commands'], 'edits to files, new files and listed commands'],
	] as const)('names %j as "%s"', (kinds, words) => {
		setup({ kinds: [...kinds], paused: false });
		expect(screen.getByText(`Auto-approve is on: ${words} are approved without asking.`)).toBeInTheDocument();
	});

	it('pressing "Ask me every time" asks the host to pause, once per press', async () => {
		const { onPause } = setup({ kinds: ['edit_file'], paused: false });
		await userEvent.click(screen.getByRole('button', { name: 'Ask me every time' }));
		expect(onPause).toHaveBeenCalledTimes(1);
		expect(onPause).toHaveBeenCalledWith(true);
	});

	it('when paused it says every call asks, and the button resumes', async () => {
		const { onPause } = setup({ kinds: ['edit_file', 'commands'], paused: true });
		expect(screen.getByText('Auto-approve is paused: every call asks.')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Ask me every time' })).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
		expect(onPause).toHaveBeenCalledWith(false);
	});

	it('the button is reachable and pressable from the keyboard', async () => {
		const { onPause } = setup({ kinds: ['commands'], paused: false });
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Ask me every time' })).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		expect(onPause).toHaveBeenCalledWith(true);
	});
});
