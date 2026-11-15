import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { PendingRequest } from '@mittr/protocol';
import { PendingCard } from './PendingCard';

const approval: Extract<PendingRequest, { kind: 'approval' }> = {
	kind: 'approval',
	id: 'r1',
	callId: 'c1',
	title: 'Read config/.env.production',
	path: 'config/.env.production',
	destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
};
const question: Extract<PendingRequest, { kind: 'question' }> = {
	kind: 'question',
	id: 'q1',
	callId: 'c2',
	question: 'Which environment?',
	options: ['staging', 'production'],
	shortened: false,
};

function setup(pending: PendingRequest) {
	const onApprove = vi.fn();
	const onReject = vi.fn();
	const onAnswer = vi.fn();
	const view = render(<PendingCard pending={pending} onApprove={onApprove} onReject={onReject} onAnswer={onAnswer} />);
	return { onApprove, onReject, onAnswer, ...view };
}

describe('PendingCard: approval', () => {
	it('shows what is being approved: the title, the path, and where the text would go', () => {
		setup(approval);
		expect(screen.getByRole('group', { name: 'Approval needed' })).toBeInTheDocument();
		expect(screen.getByText('Read config/.env.production')).toBeInTheDocument();
		expect(screen.getByText('File: config/.env.production')).toBeInTheDocument();
		expect(screen.getByText(/sent to an OpenAI-compatible server \(gateway\.example\.com\)/)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
	});

	it('names the provider alone when the host is not known, and the model when nothing is known', () => {
		const { unmount } = setup({ ...approval, destination: { provider: 'anthropic' } });
		expect(screen.getByText(/sent to Anthropic\./)).toBeInTheDocument();
		unmount();
		setup({ ...approval, destination: undefined });
		expect(screen.getByText(/sent to the model\./)).toBeInTheDocument();
	});

	it('lists Reject first and gives it the keyboard focus, so Approve is never the default', () => {
		setup(approval);
		const buttons = screen.getAllByRole('button').map((b) => b.textContent);
		expect(buttons).toEqual(['Reject', 'Approve']);
		expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
		expect(screen.getByRole('button', { name: 'Approve' })).not.toHaveFocus();
	});

	it('pressing Enter or Space right after the card appears rejects', async () => {
		const first = setup(approval);
		await userEvent.keyboard('{Enter}');
		expect(first.onReject).toHaveBeenCalledWith('r1');
		expect(first.onApprove).not.toHaveBeenCalled();
		first.unmount();
		const second = setup(approval);
		await userEvent.keyboard(' ');
		expect(second.onReject).toHaveBeenCalledWith('r1');
		expect(second.onApprove).not.toHaveBeenCalled();
	});

	it('Approve posts the approval, once even when pressed twice', async () => {
		const { onApprove, onReject } = setup(approval);
		const button = screen.getByRole('button', { name: 'Approve' });
		await userEvent.click(button);
		await userEvent.click(button);
		expect(onApprove).toHaveBeenCalledTimes(1);
		expect(onApprove).toHaveBeenCalledWith('r1');
		expect(onReject).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
	});

	it('after one answer neither button posts another', async () => {
		const { onApprove, onReject } = setup(approval);
		await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
		await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
		expect(onReject).toHaveBeenCalledTimes(1);
		expect(onApprove).not.toHaveBeenCalled();
	});

	it('does not show anything the assistant wrote, only the host\'s details', () => {
		const { container } = setup(approval);
		expect(container.textContent).not.toMatch(/please approve|I need this/i);
	});
});

describe('PendingCard: question', () => {
	it('shows the question, the suggestions, an answer box, send, decline, and the note about the model', () => {
		setup(question);
		expect(screen.getByRole('group', { name: 'Question from the assistant' })).toBeInTheDocument();
		expect(screen.getByText('The assistant asks:')).toBeInTheDocument();
		expect(screen.getByText('Which environment?')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'staging' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'production' })).toBeInTheDocument();
		expect(screen.getByLabelText('Your answer')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Send answer' })).toBeDisabled();
		expect(screen.getByRole('button', { name: "Don't answer" })).toBeInTheDocument();
		expect(screen.getByText('Your answer is sent to the model.')).toBeInTheDocument();
	});

	it('puts the keyboard in the answer box, not on a button', () => {
		setup(question);
		expect(screen.getByLabelText('Your answer')).toHaveFocus();
	});

	it('pressing a suggestion sends it at once', async () => {
		const { onAnswer } = setup(question);
		await userEvent.click(screen.getByRole('button', { name: 'staging' }));
		expect(onAnswer).toHaveBeenCalledWith('q1', 'staging');
		expect(onAnswer).toHaveBeenCalledTimes(1);
	});

	it('an answer typed in the card is sent with Enter or with the button', async () => {
		const first = setup(question);
		await userEvent.type(screen.getByLabelText('Your answer'), 'qa{Enter}');
		expect(first.onAnswer).toHaveBeenCalledWith('q1', 'qa');
		first.unmount();
		const second = setup(question);
		await userEvent.type(screen.getByLabelText('Your answer'), 'dev');
		await userEvent.click(screen.getByRole('button', { name: 'Send answer' }));
		expect(second.onAnswer).toHaveBeenCalledWith('q1', 'dev');
	});

	it('an empty or blank answer is not sent', async () => {
		const { onAnswer } = setup(question);
		await userEvent.type(screen.getByLabelText('Your answer'), '   {Enter}');
		expect(onAnswer).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Send answer' })).toBeDisabled();
	});

	it('declining posts the response without an answer', async () => {
		const { onAnswer } = setup(question);
		await userEvent.click(screen.getByRole('button', { name: "Don't answer" }));
		expect(onAnswer).toHaveBeenCalledWith('q1', undefined);
	});

	it('answers once: after the first the card posts nothing more', async () => {
		const { onAnswer } = setup(question);
		await userEvent.click(screen.getByRole('button', { name: 'staging' }));
		await userEvent.click(screen.getByRole('button', { name: 'production' }));
		await userEvent.click(screen.getByRole('button', { name: "Don't answer" }));
		expect(onAnswer).toHaveBeenCalledTimes(1);
	});

	it('works without suggestions, and says when the question was shortened', () => {
		setup({ ...question, options: [], shortened: true });
		expect(screen.queryByRole('button', { name: 'staging' })).not.toBeInTheDocument();
		expect(screen.getByText('(The question was shortened.)')).toBeInTheDocument();
		expect(screen.getByLabelText('Your answer')).toBeInTheDocument();
	});
});
