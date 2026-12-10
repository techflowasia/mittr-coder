import { fireEvent, render, screen } from '@testing-library/react';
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

describe('pending document focus after host recovery', () => {
	it('restores Reject on later document focus without answering and removes the listener on unmount', () => {
		const { onApprove, onReject, unmount } = setup(approval);
		const approve = screen.getByRole('button', { name: 'Approve' });
		approve.focus();
		expect(approve).toHaveFocus();
		fireEvent(window, new Event('focus'));
		expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
		expect(onApprove).not.toHaveBeenCalled();
		expect(onReject).not.toHaveBeenCalled();
		unmount();
		const field = document.createElement('input'); document.body.append(field); field.focus();
		fireEvent(window, new Event('focus'));
		expect(field).toHaveFocus(); field.remove();
	});
});

describe('PendingCard: focus request after the editor reveals the chat', () => {
	function renderWith(focusRequest: number, pending: PendingRequest = approval) {
		const onApprove = vi.fn();
		const onReject = vi.fn();
		const onAnswer = vi.fn();
		const view = render(<PendingCard pending={pending} onApprove={onApprove} onReject={onReject} onAnswer={onAnswer} focusRequest={focusRequest} />);
		const again = (n: number) => view.rerender(<PendingCard pending={pending} onApprove={onApprove} onReject={onReject} onAnswer={onAnswer} focusRequest={n} />);
		return { onApprove, onReject, onAnswer, again };
	}

	it('puts Reject back in focus each time the request grows, without answering', () => {
		const { onApprove, onReject, again } = renderWith(0);
		const reject = screen.getByRole('button', { name: 'Reject' });
		for (const n of [1, 2]) {
			screen.getByRole('button', { name: 'Approve' }).focus();
			again(n);
			expect(reject).toHaveFocus();
		}
		expect(onApprove).not.toHaveBeenCalled();
		expect(onReject).not.toHaveBeenCalled();
	});

	it('does not move focus when the request has not changed', () => {
		const { again } = renderWith(3);
		const approve = screen.getByRole('button', { name: 'Approve' });
		approve.focus();
		again(3);
		expect(approve).toHaveFocus();
	});

	it('leaves a question card alone', () => {
		const { again } = renderWith(0, question);
		const field = document.createElement('button');
		document.body.append(field);
		field.focus();
		again(1);
		expect(field).toHaveFocus();
		field.remove();
	});
});

describe('PendingCard: approval of an MCP call', () => {
	const mcpRequest: Extract<PendingRequest, { kind: 'approval' }> = {
		kind: 'approval',
		id: 'r9',
		callId: 'c9',
		title: 'MCP tracker: create_issue',
		destination: { provider: 'anthropic' },
		mcp: { server: 'tracker', tool: 'create_issue', arguments: '{\n  "title": "<img src=x onerror=alert(1)>"\n}' },
	};

	it('shows the server, the tool and the exact arguments as text, with where the result goes, and the same choices', () => {
		setup(mcpRequest);
		expect(screen.getByText('The assistant asks to call a tool of an MCP server')).toBeInTheDocument();
		expect(screen.getByText('Server: tracker')).toBeInTheDocument();
		expect(screen.getByText('Tool: create_issue')).toBeInTheDocument();
		expect(screen.getByLabelText('The arguments')).toHaveTextContent('"title": "<img src=x onerror=alert(1)>"');
		expect(document.querySelector('img')).toBeNull();
		expect(screen.getByText(/What it returns is sent to Anthropic/)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
	});

	it('says when the arguments were cut, and shows none of this for other requests', () => {
		const { unmount } = setup({ ...mcpRequest, mcp: { ...mcpRequest.mcp!, cut: true } });
		expect(screen.getByText('The arguments are cut here; the server gets all of them.')).toBeInTheDocument();
		unmount();
		setup(approval);
		expect(screen.queryByText(/Server:/)).not.toBeInTheDocument();
		expect(screen.queryByLabelText('The arguments')).not.toBeInTheDocument();
		expect(screen.queryByText(/MCP server/)).not.toBeInTheDocument();
	});
});

describe('PendingCard: approval of loading a skill', () => {
	const skillRequest: Extract<PendingRequest, { kind: 'approval' }> = {
		kind: 'approval',
		id: 'r7',
		callId: 'c7',
		title: 'Load skill openspec-propose',
		destination: { provider: 'anthropic' },
		skill: { name: 'openspec-propose', description: 'Propose a new change with all artifacts' },
	};

	it('shows the skill, its description labelled as from the file, where the text goes, and the same choices', () => {
		setup(skillRequest);
		expect(screen.getByText('The assistant asks to load a skill')).toBeInTheDocument();
		expect(screen.getByText('Load skill openspec-propose')).toBeInTheDocument();
		expect(screen.getByText('Skill: openspec-propose')).toBeInTheDocument();
		expect(screen.getByText('From the skill file: Propose a new change with all artifacts')).toBeInTheDocument();
		expect(screen.getByText(/the text of this skill is sent to Anthropic\./)).toBeInTheDocument();
		expect(screen.getByText(/gives no permission/)).toBeInTheDocument();
		expect(screen.queryByText(/the text of the file is sent/)).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
	});

	it('shows a description as text, never as markup, and leaves the line out when there is none', () => {
		const { unmount } = setup({ ...skillRequest, skill: { name: 'a', description: '<img src=x onerror=alert(1)> **bold**' } });
		expect(screen.getByText('From the skill file: <img src=x onerror=alert(1)> **bold**')).toBeInTheDocument();
		expect(document.querySelector('img')).toBeNull();
		unmount();
		setup({ ...skillRequest, skill: { name: 'a', description: '' } });
		expect(screen.queryByText(/From the skill file/)).not.toBeInTheDocument();
	});

	it('keeps Reject focused so a stray Enter cannot approve, and posts one answer', async () => {
		const { onApprove, onReject } = setup(skillRequest);
		expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		expect(onReject).toHaveBeenCalledTimes(1);
		expect(onApprove).not.toHaveBeenCalled();
	});

	it('shows none of this for other requests', () => {
		setup(approval);
		expect(screen.queryByText(/Skill:/)).not.toBeInTheDocument();
		expect(screen.queryByText(/load a skill/)).not.toBeInTheDocument();
		expect(screen.queryByText(/From the skill file/)).not.toBeInTheDocument();
	});
});

describe('PendingCard: approval from a sub-agent', () => {
	it('says a sub-agent is asking only when the host marked it, and shows the same choices', () => {
		const { unmount } = setup({ ...approval, subAgent: true });
		expect(screen.getByText('A sub-agent is asking, not the assistant itself.')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
		unmount();
		setup(approval);
		expect(screen.queryByText(/sub-agent is asking/)).not.toBeInTheDocument();
	});
});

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

const change: Extract<PendingRequest, { kind: 'approval' }> = {
	kind: 'approval',
	id: 'c1',
	callId: 'call',
	title: 'Edit src/app.ts',
	path: 'src/app.ts',
	change: 'edit',
	diff: {
		lines: [
			{ kind: 'gap', text: '' },
			{ kind: 'context', text: 'one' },
			{ kind: 'remove', text: 'const a = 1;' },
			{ kind: 'add', text: 'const a = 2;' },
			{ kind: 'context', text: 'three' },
		],
		added: 1,
		removed: 1,
		omitted: 0,
	},
};

describe('PendingCard: a change to a file', () => {
	it('shows the path, that it is an edit, the marked lines, the counts, and Approve and Reject with Reject focused', () => {
		setup(change);
		expect(screen.getByRole('group', { name: 'Approval needed' })).toBeInTheDocument();
		expect(screen.getByText('The assistant asks to change a file')).toBeInTheDocument();
		expect(screen.getByText('Edit src/app.ts')).toBeInTheDocument();
		expect(screen.getByText('File: src/app.ts')).toBeInTheDocument();
		expect(screen.getByText('1 added, 1 removed')).toBeInTheDocument();
		const lines = [...screen.getByRole('group', { name: 'The change' }).querySelectorAll('.diff-line')];
		expect(lines.map((l) => l.textContent)).toEqual(['\u22EF', ' one', '-const a = 1;', '+const a = 2;', ' three']);
		expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Reject', 'Approve']);
		expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
		expect(screen.getByText('If you approve, this change is written to the file.')).toBeInTheDocument();
		expect(screen.queryByText(/sent to/)).not.toBeInTheDocument();
	});

	it('tells added and removed lines apart by a mark, not by colour alone', () => {
		const { container } = setup(change);
		const marks = (kind: string) => [...container.querySelectorAll(`.diff-line.${kind} .mark`)].map((m) => m.textContent);
		expect(marks('add')).toEqual(['+']);
		expect(marks('remove')).toEqual(['-']);
		expect(marks('context')).toEqual([' ', ' ']);
		expect(container.querySelector('.diff-line.add')?.getAttribute('title')).toBe('added');
	});

	it('says that a new file is new, and shows its lines as additions', () => {
		setup({ ...change, title: 'Create src/new.ts', path: 'src/new.ts', change: 'create', diff: { lines: [{ kind: 'add', text: 'export {};' }], added: 1, removed: 0, omitted: 0 } });
		expect(screen.getByText('This is a new file.')).toBeInTheDocument();
		expect(screen.getByText('1 added, 0 removed')).toBeInTheDocument();
	});

	it('says how many lines of a cut change are not shown', () => {
		const { unmount } = setup({ ...change, diff: { ...change.diff!, omitted: 7 } });
		expect(screen.getByText('7 more lines of the change are not shown.')).toBeInTheDocument();
		unmount();
		setup({ ...change, diff: { ...change.diff!, omitted: 1 } });
		expect(screen.getByText('1 more line of the change is not shown.')).toBeInTheDocument();
	});

	it('flags a line that was cut', () => {
		setup({ ...change, diff: { lines: [{ kind: 'add', text: 'x'.repeat(10), shortened: true }], added: 1, removed: 0, omitted: 0 } });
		expect(screen.getByText(/xxxxxxxxxx.*\(line cut\)/)).toBeInTheDocument();
	});

	it('shows text that looks like markup as plain text and creates no elements from it', () => {
		const html = '<img src=x onerror="alert(1)"> **bold** [link](http://example.com) <b>hi</b>';
		const { container } = setup({ ...change, diff: { lines: [{ kind: 'add', text: html }], added: 1, removed: 0, omitted: 0 } });
		expect(screen.getByText(html, { exact: false })).toBeInTheDocument();
		expect(container.querySelector('img, b, a')).toBeNull();
		expect(container.querySelector('.diff')?.textContent).toContain('**bold**');
	});

	it('Enter on the focused Reject rejects, and Approve posts once', async () => {
		const first = setup(change);
		await userEvent.keyboard('{Enter}');
		expect(first.onReject).toHaveBeenCalledWith('c1');
		expect(first.onApprove).not.toHaveBeenCalled();
		first.unmount();
		const second = setup(change);
		const approve = screen.getByRole('button', { name: 'Approve' });
		await userEvent.click(approve);
		await userEvent.click(approve);
		expect(second.onApprove).toHaveBeenCalledTimes(1);
	});
});

const commandRequest: Extract<PendingRequest, { kind: 'approval' }> = {
	kind: 'approval',
	id: 'k1',
	callId: 'call',
	title: 'Run: npm test',
	destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
	command: { text: 'npm test', timeoutSeconds: 60, folder: '/work/app' },
};

describe('PendingCard: a command', () => {
	it('shows the command, the folder, the limit, that it runs on the computer with the user\'s permissions, and where the output goes', () => {
		setup(commandRequest);
		expect(screen.getByRole('group', { name: 'Approval needed' })).toBeInTheDocument();
		expect(screen.getByText('The assistant asks to run a command')).toBeInTheDocument();
		expect(screen.getByLabelText('The command').textContent).toBe('npm test');
		expect(screen.getByText('Folder: /work/app')).toBeInTheDocument();
		expect(screen.getByText('Time limit: 60 seconds.')).toBeInTheDocument();
		expect(screen.getByText('Runs on your computer with your permissions. Its output is sent to an OpenAI-compatible server (gateway.example.com).')).toBeInTheDocument();
		expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Reject', 'Approve']);
		expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
	});

	it('names the model when the destination is not known, and omits the folder when the host gave none', () => {
		setup({ ...commandRequest, destination: undefined, command: { text: 'ls', timeoutSeconds: 5 } });
		expect(screen.getByText('Runs on your computer with your permissions. Its output is sent to the model.')).toBeInTheDocument();
		expect(screen.queryByText(/^Folder:/)).not.toBeInTheDocument();
		expect(screen.getByText('Time limit: 5 seconds.')).toBeInTheDocument();
	});

	it('shows every line with its indentation, exactly as given', () => {
		const text = 'if true; then\n\techo "a   b"\n    echo done\nfi';
		setup({ ...commandRequest, command: { text, timeoutSeconds: 60 } });
		const block = screen.getByLabelText('The command');
		expect(block.textContent).toBe(text);
		expect(block.tagName).toBe('PRE');
	});

	it('shows text that looks like markup as plain text and creates no elements from it', () => {
		const text = '<img src=x onerror="alert(1)"> **bold** [link](http://example.com) <b>hi</b> `tick`';
		const { container } = setup({ ...commandRequest, command: { text, timeoutSeconds: 60 } });
		expect(screen.getByLabelText('The command').textContent).toBe(text);
		expect(container.querySelector('img, b, a, code')).toBeNull();
	});

	it('keeps a long command whole: nothing is cut, however long', () => {
		const text = `echo ${'x'.repeat(1900)}`;
		setup({ ...commandRequest, command: { text, timeoutSeconds: 60 } });
		expect(screen.getByLabelText('The command').textContent).toBe(text);
	});

	it('does not show anything the assistant wrote, and no output', () => {
		const { container } = setup(commandRequest);
		expect(container.textContent).not.toMatch(/please approve|I need this|only list/i);
		expect(container.querySelector('.diff')).toBeNull();
		expect(screen.queryByText(/sent to the model\.$/)).not.toBeInTheDocument();
	});

	it('Enter on the focused Reject rejects, and Approve posts once', async () => {
		const first = setup(commandRequest);
		await userEvent.keyboard('{Enter}');
		expect(first.onReject).toHaveBeenCalledWith('k1');
		expect(first.onApprove).not.toHaveBeenCalled();
		first.unmount();
		const second = setup(commandRequest);
		const approve = screen.getByRole('button', { name: 'Approve' });
		await userEvent.click(approve);
		await userEvent.click(approve);
		expect(second.onApprove).toHaveBeenCalledTimes(1);
		expect(second.onApprove).toHaveBeenCalledWith('k1');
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
