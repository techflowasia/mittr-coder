import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Composer } from './Composer';

function setup(props: Partial<Parameters<typeof Composer>[0]> = {}) {
	const onSend = vi.fn();
	const onStop = vi.fn();
	const onDraft = vi.fn();
	render(<Composer running={false} initialDraft="" onDraft={onDraft} onSend={onSend} onStop={onStop} {...props} />);
	return { onSend, onStop, onDraft, box: screen.getByLabelText('Message') };
}

describe('Composer', () => {
	it('sends with Enter and clears the box', async () => {
		const { onSend, box } = setup();
		await userEvent.type(box, 'Hi{Enter}');
		expect(onSend).toHaveBeenCalledWith('Hi');
		expect(box).toHaveValue('');
	});

	it('Shift+Enter inserts a newline instead of sending', async () => {
		const { onSend, box } = setup();
		await userEvent.type(box, 'a{Shift>}{Enter}{/Shift}b');
		expect(onSend).not.toHaveBeenCalled();
		expect(box).toHaveValue('a\nb');
	});

	it('ignores empty and whitespace-only messages', async () => {
		const { onSend, box } = setup();
		await userEvent.type(box, '{Enter}');
		await userEvent.type(box, '   {Enter}');
		expect(onSend).not.toHaveBeenCalled();
	});

	it('shows optional picker shortcuts only when their host features are available', () => {
		setup();
		expect(screen.getByLabelText('Message')).toHaveAttribute('placeholder', 'Message Mittr Code (Enter to send, Shift+Enter for a new line)');
	});

	it('keeps keyboard hints accessible without duplicating the visible placeholder', () => {
		setup({ onMentionSearch: vi.fn() });
		expect(screen.getByLabelText('Message')).toHaveAttribute('id', 'message-box');
		expect(screen.getByText('Mention a file or start typing a message')).toHaveAttribute('for', 'message-box');
	});

	it('shows Stop instead of Send while running, and Stop cancels', async () => {
		const { onStop } = setup({ running: true });
		expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
		await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
		expect(onStop).toHaveBeenCalledOnce();
	});

	it('does not send with Enter while a reply is running', async () => {
		const { onSend, box } = setup({ running: true });
		await userEvent.type(box, 'next{Enter}');
		expect(onSend).not.toHaveBeenCalled();
	});

	it('reports the draft as it changes and restores a saved draft', async () => {
		const { onDraft, box } = setup({ initialDraft: 'saved' });
		expect(box).toHaveValue('saved');
		await userEvent.type(box, '!');
		expect(onDraft).toHaveBeenLastCalledWith('saved!');
	});

	it('is off while the assistant waits: the box is disabled and nothing can be sent', async () => {
		const { onSend, box } = setup({ running: true, waiting: true });
		expect(box).toBeDisabled();
		await userEvent.type(box, 'Hi{Enter}');
		expect(onSend).not.toHaveBeenCalled();
		expect(box).toHaveValue('');
	});

	it('still lets the user stop while the assistant waits', async () => {
		const { onStop } = setup({ running: true, waiting: true });
		await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
		expect(onStop).toHaveBeenCalled();
	});

	it('is enabled again when the wait is over', () => {
		const { box } = setup({ running: false, waiting: false });
		expect(box).toBeEnabled();
	});

	it('keeps a draft typed before the wait', () => {
		const { box } = setup({ waiting: true, initialDraft: 'half a thought' });
		expect(box).toHaveValue('half a thought');
		expect(box).toBeDisabled();
	});
});
