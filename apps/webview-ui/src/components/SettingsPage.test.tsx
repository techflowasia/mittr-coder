import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SettingsView } from '@mittr/protocol';
import { SettingsPage, type SettingsPageProps } from './SettingsPage';

const view = (over: Partial<SettingsView> = {}): SettingsView => ({
	values: {
		'mittr.environment': 'prod',
		'anthropic.baseUrl': '',
		'openaiCompatible.baseUrl': '',
		'history.enabled': true,
		'suggestions.enabled': false,
		maxSteps: 25,
		contextWindow: 100000,
		'autoApprove.editFile': false,
		'autoApprove.createFile': false,
		'autoApprove.commands': [],
	},
	overridden: [],
	mcp: { names: [], invalid: 0 },
	trusted: true,
	...over,
});

function setup(v: SettingsView = view(), props: Partial<SettingsPageProps> = {}) {
	const handlers = { onBack: vi.fn(), onChange: vi.fn(), onModelChange: vi.fn(), onSignIn: vi.fn(), onSignOut: vi.fn(), onOpen: vi.fn() };
	const result = render(
		<SettingsPage view={v} running={false} provider="anthropic" model="m1" recentModels={['m1']} mittrStatus={undefined} {...handlers} {...props} />
	);
	return { ...handlers, ...result };
}

describe('SettingsPage', () => {
	it('shows the request cost and changes suggestions with a switch only', async () => {
		const { onChange } = setup();
		expect(screen.getByText(/Uses one extra request per completed reply/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole('switch', { name: 'Suggested next prompts' }));
		expect(onChange).toHaveBeenCalledWith('suggestions.enabled', true);
	});
	it('shows the five groups in order, with a search box and a chip for each', () => {
		setup();
		const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
		expect(headings).toEqual(['Account', 'Model', 'Permissions', 'Behavior', 'Advanced']);
		expect(screen.getByRole('searchbox', { name: 'Search settings' })).toBeInTheDocument();
		const chips = within(screen.getByRole('navigation', { name: 'Setting groups' })).getAllByRole('button');
		expect(chips.map((c) => c.textContent)).toEqual(['Account', 'Model', 'Permissions', 'Behavior', 'Advanced']);
	});

	it('a switch asks for the change at once, with no Save button', async () => {
		const { onChange } = setup();
		await userEvent.click(screen.getByRole('switch', { name: 'Edit files without asking' }));
		expect(onChange).toHaveBeenCalledWith('autoApprove.editFile', true);
		expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
	});

	it('a number is sent when the field is left, and only when it changed', async () => {
		const { onChange } = setup();
		const field = screen.getByLabelText('Step limit');
		await userEvent.clear(field);
		await userEvent.type(field, '40');
		await userEvent.tab();
		expect(onChange).toHaveBeenCalledWith('maxSteps', 40);
		onChange.mockClear();
		await userEvent.click(field);
		await userEvent.tab();
		expect(onChange).not.toHaveBeenCalled();
	});

	it('a field that is not a number is not sent, and says so', async () => {
		const { onChange } = setup();
		const field = screen.getByLabelText('Step limit');
		await userEvent.clear(field);
		await userEvent.tab();
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole('alert')).toHaveTextContent('Enter a number.');
	});

	it('the base URL of the chosen provider is sent when the field is left', async () => {
		const { onChange } = setup();
		const field = screen.getByLabelText('Base URL');
		await userEvent.type(field, 'https://gateway.example.com');
		await userEvent.tab();
		expect(onChange).toHaveBeenCalledWith('anthropic.baseUrl', 'https://gateway.example.com');
	});

	it('the base URL follows the provider, and is absent for Mittr', () => {
		const first = setup(view(), { provider: 'openai-compatible' });
		expect(screen.getByLabelText('Base URL')).toHaveAttribute('id', 'setting-openaiCompatible.baseUrl');
		first.unmount();
		setup(view(), { provider: 'mittr' });
		expect(screen.queryByLabelText('Base URL')).toBeNull();
	});

	it('commands are added and removed as a whole list', async () => {
		const { onChange } = setup(view({ values: { ...view().values, 'autoApprove.commands': ['npm test'] } }));
		await userEvent.type(screen.getByLabelText('Commands that run without asking', { selector: 'input' }), 'git status{Enter}');
		expect(onChange).toHaveBeenCalledWith('autoApprove.commands', ['npm test', 'git status']);
		await userEvent.click(screen.getByRole('button', { name: 'Remove: npm test' }));
		expect(onChange).toHaveBeenCalledWith('autoApprove.commands', []);
	});

	it('a refusal is shown on its own row, and a saved change says Saved', () => {
		const { rerender } = setup(view({ refused: { key: 'maxSteps', reason: 'The step limit must be at least 1.' } }));
		expect(screen.getByRole('alert')).toHaveTextContent('The step limit must be at least 1.');
		rerender(
			<SettingsPage
				view={view({ saved: { key: 'history.enabled', seq: 1 } })}
				running={false}
				provider="anthropic"
				model="m1"
				recentModels={['m1']}
				mittrStatus={undefined}
				onBack={vi.fn()}
				onChange={vi.fn()}
				onModelChange={vi.fn()}
				onSignIn={vi.fn()}
				onSignOut={vi.fn()}
				onOpen={vi.fn()}
			/>
		);
		expect(screen.getByRole('status')).toHaveTextContent('Saved');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('says when a workspace sets its own value', () => {
		setup(view({ overridden: ['maxSteps'] }));
		expect(screen.getByText(/workspace sets its own value/)).toBeInTheDocument();
	});

	it('while a reply runs the locked controls are disabled and the Behavior ones stay usable', () => {
		setup(view(), { running: true });
		expect(screen.getByRole('switch', { name: 'Edit files without asking' })).toBeDisabled();
		expect(screen.getByRole('switch', { name: 'Create files without asking' })).toBeDisabled();
		expect(screen.getByLabelText('Base URL')).toBeDisabled();
		expect(screen.getByLabelText('Mittr server')).toBeDisabled();
		expect(screen.getByRole('switch', { name: 'Save conversations' })).toBeEnabled();
		expect(screen.getByLabelText('Step limit')).toBeEnabled();
		expect(screen.getByLabelText('Context window (tokens)')).toBeEnabled();
	});

	it('warns when the workspace is not trusted', () => {
		setup(view({ trusted: false }));
		expect(screen.getByText(/not trusted/)).toBeInTheDocument();
	});

	it('changes the server through the select', async () => {
		const { onChange } = setup();
		await userEvent.selectOptions(screen.getByLabelText('Mittr server'), 'dev');
		expect(onChange).toHaveBeenCalledWith('mittr.environment', 'dev');
	});

	it('MCP servers are only listed, with Manage opening the editor setting', async () => {
		const { onOpen } = setup(view({ mcp: { names: ['git', 'files'], invalid: 2 } }));
		const list = screen.getByRole('list', { name: 'MCP servers' });
		expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['git', 'files']);
		expect(screen.getByText('2 entries are not valid and are ignored.')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Manage' }));
		expect(onOpen).toHaveBeenCalledWith('mcp');
		await userEvent.click(screen.getByRole('button', { name: 'Open all settings in the editor' }));
		expect(onOpen).toHaveBeenCalledWith('all');
	});

	it('the account group offers Sign in, or Sign out with the name', async () => {
		const first = setup();
		await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
		expect(first.onSignIn).toHaveBeenCalled();
		first.unmount();
		const second = setup(view(), { mittrStatus: { provider: 'mittr', keyPresent: false, signedIn: true, displayName: 'Ada' } });
		expect(screen.getByText('Signed in as Ada')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
		expect(second.onSignOut).toHaveBeenCalled();
	});

	it('the model keeps using the existing model choice', async () => {
		const { onModelChange } = setup();
		const field = screen.getByDisplayValue('m1');
		await userEvent.clear(field);
		await userEvent.type(field, 'm2');
		await userEvent.tab();
		expect(onModelChange).toHaveBeenCalledWith('anthropic', 'm2');
	});

	it('search keeps the groups that match and says when none do', async () => {
		setup();
		const box = screen.getByRole('searchbox', { name: 'Search settings' });
		await userEvent.type(box, 'context');
		expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Behavior']);
		await userEvent.clear(box);
		await userEvent.type(box, 'zzzz');
		expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
		expect(screen.getByText(/No settings match/)).toBeInTheDocument();
	});

	it('Back and Escape both close the page', async () => {
		const { onBack } = setup();
		await userEvent.click(screen.getByRole('button', { name: 'Back' }));
		expect(onBack).toHaveBeenCalledTimes(1);
		await userEvent.click(screen.getByLabelText('Search settings'));
		await userEvent.keyboard('{Escape}');
		expect(onBack).toHaveBeenCalledTimes(2);
	});

	it('shows no key or secret field', () => {
		setup();
		expect(screen.queryByLabelText(/api key|secret|password|access token/i)).toBeNull();
	});
});
