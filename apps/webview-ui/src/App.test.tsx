import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { fakeHost, fromHost, panelState } from './fixtures';

describe('App', () => {
	it('hides suggestions for non-editor hosts and existing drafts', () => {
		const host = fakeHost({ draft: 'existing draft' });
		const { unmount } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ suggestions: ['approve'] }) }));
		expect(screen.queryByRole('button', { name: 'approve' })).not.toBeInTheDocument();
		unmount();
		render(<App host={fakeHost(undefined, { editorSetup: false })} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ suggestions: ['approve'] }) }));
		expect(screen.queryByRole('button', { name: 'approve' })).not.toBeInTheDocument();
	});
	it('hides suggestions during a reply or approval without answering the approval', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ running: true, suggestions: ['approve'] }) }));
		expect(screen.queryByRole('button', { name: 'approve' })).not.toBeInTheDocument();
		act(() => fromHost({ type: 'state', state: panelState({ suggestions: ['approve'], pending: { kind: 'approval', id: 'p1', callId: 'c1', title: 'Read secret', path: '.env', destination: { provider: 'anthropic' } } }) }));
		expect(screen.queryByRole('button', { name: 'approve' })).not.toBeInTheDocument();
		expect(host.posted).toEqual([{ type: 'ready' }]);
	});
	it('suggestions fill an editable draft without sending, then send only after Enter', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ suggestions: ['ทดสอบต่อ', '<b>test</b>'] }) }));
		expect(screen.getByRole('button', { name: '<b>test</b>' })).toHaveTextContent('<b>test</b>');
		await userEvent.click(screen.getByRole('button', { name: 'ทดสอบต่อ' }));
		const box = screen.getByLabelText('Message');
		expect(box).toHaveValue('ทดสอบต่อ');
		expect(box).toHaveFocus();
		expect(host.saved).toEqual({ draft: 'ทดสอบต่อ' });
		expect(host.posted).toEqual([{ type: 'ready' }]);
		await userEvent.type(box, 'อีก{Enter}');
		expect(host.posted).toContainEqual({ type: 'send', text: 'ทดสอบต่ออีก' });
	});
	it('Shift+Tab reaches suggestions and Enter inserts an editable draft without sending', async () => {
		const user = userEvent.setup();
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ suggestions: ['Run tests', 'ทดสอบต่อ'] }) }));
		const box = screen.getByLabelText('Message');
		expect(box).toHaveFocus();
		await user.tab({ shift: true });
		expect(screen.getByRole('button', { name: 'Dismiss suggestions' })).toHaveFocus();
		await user.tab({ shift: true });
		expect(screen.getByRole('button', { name: 'ทดสอบต่อ' })).toHaveFocus();
		await user.keyboard('{Enter}');
		expect(box).toHaveValue('ทดสอบต่อ');
		expect(box).toHaveFocus();
		expect(host.posted).toEqual([{ type: 'ready' }]);
		await user.keyboard(' edited');
		expect(box).toHaveValue('ทดสอบต่อ edited');
		expect(host.posted).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: 'send' })]));
	});
	it('typing cancels an in-flight suggestion request before it has a result', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.type(screen.getByLabelText('Message'), 'x');
		expect(host.posted).toContainEqual({ type: 'suggestions_clear' });
	});
	it('dismiss and other hosts never send a suggestion', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ suggestions: ['Run tests'] }) }));
		await userEvent.click(screen.getByRole('button', { name: 'Dismiss suggestions' }));
		expect(screen.queryByRole('group', { name: 'Suggested next prompts' })).not.toBeInTheDocument();
		expect(host.posted).toEqual([{ type: 'ready' }, { type: 'suggestions_clear' }]);
	});
	it('announces ready, then renders a streamed conversation from host messages', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		expect(host.posted).toEqual([{ type: 'ready' }]);

		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({
					running: true,
					transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Hi' } }],
				}),
			})
		);
		act(() => fromHost({ type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'Hel' } }));
		expect(screen.getByText('Hel')).toBeInTheDocument();
		act(() => fromHost({ type: 'event', event: { type: 'message_delta', messageId: 'a1', text: 'lo' } }));
		expect(screen.getByText('Hello')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
	});

	it('a chat reveal does not sign in, send, stop, restart or duplicate running work', () => {
		const host = fakeHost({ draft: 'unsent draft' });
		render(<App host={host} />);
		act(() => fromHost({ type: 'focus_chat' }));
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({
					running: true,
					transcript: [
						{ kind: 'message', message: { id: 'a1', role: 'assistant', content: 'Still running' } },
						{ kind: 'tool', id: 'c1', name: 'run_command', summary: 'Running command', state: 'running' },
					],
				}),
			})
		);
		act(() => fromHost({ type: 'focus_chat' }));
		act(() => fromHost({ type: 'focus_chat' }));
		expect(screen.getAllByText('Still running')).toHaveLength(1);
		expect(screen.getAllByRole('group', { name: 'Tool: Running command' })).toHaveLength(1);
		expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
		expect(screen.getByLabelText('Message')).toHaveValue('unsent draft');
		expect(host.posted).toEqual([{ type: 'ready' }]);
	});

	it('a chat reveal on the sign-in gate posts nothing', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ provider: 'mittr', providers: [{ provider: 'mittr', keyPresent: false, signedIn: false }] }) }));
		act(() => fromHost({ type: 'focus_chat' }));
		expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();
		expect(host.posted).toEqual([{ type: 'ready' }]);
	});

	it('shows an error from the provider and lets the user send again', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() =>
			fromHost({ type: 'snapshot', state: panelState({ running: true, transcript: [] }) })
		);
		act(() => fromHost({ type: 'event', event: { type: 'error', message: 'Authentication failed' } }));
		act(() => fromHost({ type: 'event', event: { type: 'done', reason: 'error' } }));
		expect(screen.getByRole('alert')).toHaveTextContent('Authentication failed');
		await userEvent.type(screen.getByLabelText('Message'), 'again{Enter}');
		expect(host.posted).toContainEqual({ type: 'send', text: 'again' });
	});

	it('New chat posts new_chat', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.click(screen.getByRole('button', { name: 'New chat' }));
		expect(host.posted).toContainEqual({ type: 'new_chat' });
	});

	it('keeps the unsent draft in webview state and restores it after a reload', async () => {
		const host = fakeHost();
		const first = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.type(screen.getByLabelText('Message'), 'half typed');
		expect(host.saved).toEqual({ draft: 'half typed' });
		first.unmount();

		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		expect(screen.getByLabelText('Message')).toHaveValue('half typed');
	});

	it('ignores messages that are not host messages', () => {
		render(<App host={fakeHost()} />);
		act(() => fromHost('garbage'));
		act(() => fromHost(null));
		expect(screen.getByText('Loading…')).toBeInTheDocument();
	});

	it('sends set_attachments when a chip is removed', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({ chips: [{ kind: 'file', path: 'src/app.ts', truncated: false, enabled: true }] }),
			})
		);
		await userEvent.click(screen.getByRole('button', { name: /Remove file/ }));
		expect(host.posted).toContainEqual({ type: 'set_attachments', fileEnabled: false, selectionEnabled: true });
	});

	it('shows chips on a sent message', () => {
		render(<App host={fakeHost()} />);
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({
					transcript: [
						{
							kind: 'message',
							message: { id: 'u1', role: 'user', content: 'Explain' },
							attachments: [{ kind: 'selection', path: 'src/app.ts', startLine: 3, endLine: 9, truncated: true }],
						},
					],
				}),
			})
		);
		expect(screen.getByText('src/app.ts:3-9 (truncated)')).toBeInTheDocument();
	});

	describe('checkpoint', () => {
		const checkpoint = { id: 'cp-7', files: [{ path: 'src/app.ts', action: 'restore' as const }], commandRan: false };

		it('shows the bar the host reports, posts the undo with its id, and drops it when the host stops reporting it', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ checkpoint }) }));
			await userEvent.click(screen.getByRole('button', { name: 'Undo this change' }));
			expect(host.posted.at(-1)).toEqual({ type: 'undo_changes', id: 'cp-7' });
			act(() => fromHost({ type: 'state', state: panelState({}) }));
			expect(screen.queryByRole('region', { name: 'Last changes' })).not.toBeInTheDocument();
		});

		it('is not shown while a reply runs', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ checkpoint, running: true }) }));
			expect(screen.queryByRole('region', { name: 'Last changes' })).not.toBeInTheDocument();
		});
	});

	describe('mode', () => {
		it('shows the host\'s mode, posts a change, and keeps showing what the host reports', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ mode: 'architect' }) }));
			expect(screen.getByRole('button', { name: 'Mode' })).toHaveTextContent('Architect');
			await userEvent.click(screen.getByRole('button', { name: 'Mode' }));
			await userEvent.click(screen.getByRole('option', { name: 'Debug' }));
			expect(host.posted.at(-1)).toEqual({ type: 'set_mode', mode: 'debug' });
			expect(screen.getByRole('button', { name: 'Mode' })).toHaveTextContent('Architect');
			act(() => fromHost({ type: 'state', state: panelState({ mode: 'debug' }) }));
			expect(screen.getByRole('button', { name: 'Mode' })).toHaveTextContent('Debug');
		});

		it('is disabled while a reply runs and survives a new snapshot', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ mode: 'debug', running: true }) }));
			expect(screen.getByRole('button', { name: 'Mode' })).toBeDisabled();
			act(() => fromHost({ type: 'snapshot', state: panelState({ mode: 'debug', running: false }) }));
			expect(screen.getByRole('button', { name: 'Mode' })).toBeEnabled();
			expect(screen.getByRole('button', { name: 'Mode' })).toHaveTextContent('Debug');
		});
	});

	describe('mentions', () => {
		it('typing @ asks the host for files, shows what the host answers, and choosing posts the choice and shows the chip the host then reports', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({}) }));
			await userEvent.type(screen.getByLabelText('Message'), '@ap');
			await waitFor(() => expect(host.posted.some((m) => (m as { type: string }).type === 'mention_search')).toBe(true));
			const search = host.posted.filter((m) => (m as { type: string }).type === 'mention_search').at(-1) as { id: number; query: string };
			expect(search.query).toBe('ap');
			act(() => fromHost({ type: 'mention_results', id: search.id, paths: ['src/app.ts'], incomplete: false }));
			await userEvent.keyboard('{Enter}');
			expect(host.posted.at(-1)).toEqual({ type: 'mention_add', path: 'src/app.ts' });
			expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('@src/app.ts ');
			act(() => fromHost({ type: 'state', state: panelState({ mentions: ['src/app.ts'] }) }));
			expect(screen.getByRole('group', { name: 'Mentioned files' })).toHaveTextContent('@src/app.ts');
		});

		it('removing a chip posts mention_remove, and the chips come back after a snapshot', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ mentions: ['a.ts', 'b.ts'] }) }));
			await userEvent.click(screen.getByRole('button', { name: 'Remove mention a.ts' }));
			expect(host.posted.at(-1)).toEqual({ type: 'mention_remove', path: 'a.ts' });
			act(() => fromHost({ type: 'snapshot', state: panelState({ mentions: ['b.ts'] }) }));
			expect(screen.queryByText('@a.ts')).not.toBeInTheDocument();
			expect(screen.getByText('@b.ts')).toBeInTheDocument();
		});

		it('with no chips nothing is shown, and the notice for a refused file shows with the other context notices', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ contextNotice: '.env was not attached: it is excluded because it may contain secrets.' }) }));
			expect(screen.queryByRole('group', { name: 'Mentioned files' })).not.toBeInTheDocument();
			expect(screen.getByText(/\.env was not attached/)).toBeInTheDocument();
		});
	});

	describe('settings', () => {
		const settings = {
			values: {
				'mittr.environment': 'prod' as const,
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
		};

		it('the title comes first, then the gear sits next to History, with New chat last', () => {
			render(<App host={fakeHost()} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({}) }));
			const bar = screen.getByRole('banner');
			expect(bar.firstElementChild?.tagName).toBe('H1');
			const names = within(bar)
				.getAllByRole('button')
				.map((b) => b.getAttribute('aria-label'));
			expect(names).toEqual(['Settings', 'History', 'New chat']);
			const group = screen.getByRole('button', { name: 'Settings' }).parentElement;
			expect(group).toBe(screen.getByRole('button', { name: 'History' }).parentElement);
		});

		it('the gear asks the host to show the page, and again to hide it', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({}) }));
			await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
			expect(host.posted.at(-1)).toEqual({ type: 'settings_show' });
			act(() => fromHost({ type: 'state', state: panelState({ settings }) }));
			expect(screen.getByRole('region', { name: 'Settings' })).toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-pressed', 'true');
			await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
			expect(host.posted.at(-1)).toEqual({ type: 'settings_hide' });
			act(() => fromHost({ type: 'state', state: panelState({}) }));
			expect(screen.queryByRole('region', { name: 'Settings' })).not.toBeInTheDocument();
		});

		it('the page replaces the conversation while it is open, and a change is posted as set_setting', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			const transcript = [{ kind: 'message' as const, message: { id: 'u1', role: 'user' as const, content: 'my question' } }];
			act(() => fromHost({ type: 'snapshot', state: panelState({ transcript, settings }) }));
			expect(screen.queryByText('my question')).not.toBeInTheDocument();
			await userEvent.click(screen.getByRole('switch', { name: 'Save conversations' }));
			expect(host.posted.at(-1)).toEqual({ type: 'set_setting', key: 'history.enabled', value: false });
			act(() => fromHost({ type: 'state', state: panelState({ transcript }) }));
			expect(screen.getByText('my question')).toBeInTheDocument();
		});

		it('Mode and Model stay in the composer while the page is open', () => {
			render(<App host={fakeHost()} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ settings }) }));
			const composer = screen.getByLabelText('Message').closest('.composer') ?? document.body;
			expect(within(composer as HTMLElement).getByRole('button', { name: 'Provider' })).toBeInTheDocument();
		});

		it('a host without the feature shows no gear', () => {
			render(<App host={fakeHost(undefined, { settings: false })} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({}) }));
			expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
		});
	});

	describe('history', () => {
		const entries = [{ id: 'c1', title: 'Fix the failing test', updatedAt: 1_000_000, messages: 4 }];

		it('the History button asks the host to show the list, and again to hide it', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({}) }));
			await userEvent.click(screen.getByRole('button', { name: 'History' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_show' });
			act(() => fromHost({ type: 'state', state: panelState({ history: { entries, enabled: true } }) }));
			expect(screen.getByRole('region', { name: 'Saved conversations' })).toBeInTheDocument();
			expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute('aria-pressed', 'true');
			await userEvent.click(screen.getByRole('button', { name: 'History' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_hide' });
			act(() => fromHost({ type: 'state', state: panelState({}) }));
			expect(screen.queryByRole('region', { name: 'Saved conversations' })).not.toBeInTheDocument();
		});

		it('the list replaces the conversation while it is open, and the conversation is back when the host closes it', () => {
			const host = fakeHost();
			render(<App host={host} />);
			const transcript = [{ kind: 'message' as const, message: { id: 'u1', role: 'user' as const, content: 'my question' } }];
			act(() => fromHost({ type: 'snapshot', state: panelState({ transcript, history: { entries, enabled: true } }) }));
			expect(screen.queryByText('my question')).not.toBeInTheDocument();
			act(() => fromHost({ type: 'state', state: panelState({ transcript }) }));
			expect(screen.getByText('my question')).toBeInTheDocument();
		});

		it('open, delete, delete all, and Back post the messages the host expects', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ history: { entries, enabled: true } }) }));
			await userEvent.click(screen.getByRole('button', { name: 'Open: Fix the failing test' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_open', id: 'c1' });
			await userEvent.click(screen.getByRole('button', { name: 'Delete: Fix the failing test' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_delete', id: 'c1' });
			await userEvent.click(screen.getByRole('button', { name: 'Delete all' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_delete', id: 'c1' });
			await userEvent.click(screen.getByRole('button', { name: 'Yes, delete all' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_delete_all' });
			await userEvent.click(screen.getByRole('button', { name: 'Back' }));
			expect(host.posted.at(-1)).toEqual({ type: 'history_hide' });
		});

		it('the same list is shown again after a snapshot, as when the tab is hidden and shown', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ history: { entries, enabled: true } }) }));
			act(() => fromHost({ type: 'snapshot', state: panelState({ history: { entries, enabled: true } }) }));
			expect(screen.getAllByRole('region', { name: 'Saved conversations' })).toHaveLength(1);
			expect(screen.getByText('Fix the failing test')).toBeInTheDocument();
		});

		it('while a reply runs the list cannot open or delete', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ running: true, history: { entries, enabled: true } }) }));
			expect(screen.getByRole('button', { name: 'Open: Fix the failing test' })).toBeDisabled();
		});
	});

	describe('auto-approve', () => {
		it('shows the bar when the host says something is on, posts the pause once per press, and follows the host back', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ autoApprove: { kinds: ['edit_file'], paused: false } }) }));
			expect(screen.getByText('Auto-approve is on: edits to files are approved without asking.')).toBeInTheDocument();
			await userEvent.click(screen.getByRole('button', { name: 'Ask me every time' }));
			expect(host.posted.filter((m) => (m as { type: string }).type === 'auto_approve')).toEqual([{ type: 'auto_approve', paused: true }]);
			act(() => fromHost({ type: 'state', state: panelState({ autoApprove: { kinds: ['edit_file'], paused: true } }) }));
			expect(screen.getByText('Auto-approve is paused: every call asks.')).toBeInTheDocument();
			await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
			expect(host.posted.at(-1)).toEqual({ type: 'auto_approve', paused: false });
			act(() => fromHost({ type: 'state', state: panelState({}) }));
			expect(screen.queryByRole('region', { name: 'Auto-approve' })).not.toBeInTheDocument();
		});

		it('shows no bar when nothing is on, and the same bar again after the tab is shown again', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({}) }));
			expect(screen.queryByRole('region', { name: 'Auto-approve' })).not.toBeInTheDocument();
			act(() => fromHost({ type: 'snapshot', state: panelState({ autoApprove: { kinds: ['commands'], paused: true } }) }));
			act(() => fromHost({ type: 'snapshot', state: panelState({ autoApprove: { kinds: ['commands'], paused: true } }) }));
			expect(screen.getAllByRole('region', { name: 'Auto-approve' })).toHaveLength(1);
			expect(screen.getByText('Auto-approve is paused: every call asks.')).toBeInTheDocument();
		});

		it('a card the host marked says so', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: panelState({ transcript: [{ kind: 'tool', id: 'c1', name: 'run_command', summary: 'Run: npm test', state: 'done', auto: true }] }) }));
			expect(screen.getByRole('group', { name: 'Tool: Run: npm test' })).toHaveTextContent('Approved automatically');
		});
	});

	describe('requests the assistant is waiting on', () => {
		const waitingState = (pending: Parameters<typeof panelState>[0] extends infer T ? (T extends { pending?: infer P } ? P : never) : never) =>
			panelState({
				running: true,
				transcript: [
					{ kind: 'message', message: { id: 'u1', role: 'user', content: 'Show .env' } },
					{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read .env', state: 'waiting' },
				],
				pending,
			});
		const approval = { kind: 'approval' as const, id: 'r1', callId: 'c1', title: 'Read .env', path: '.env', destination: { provider: 'openai-compatible' as const, host: 'gateway.example.com' } };

		it('shows the approval card, turns the message box off, and posts the approval once', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(approval) }));
			expect(screen.getByRole('group', { name: 'Approval needed' })).toBeInTheDocument();
			expect(screen.getByLabelText('Message')).toBeDisabled();
			expect(screen.getByRole('button', { name: 'Reject' })).toHaveFocus();
			await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
			expect(host.posted).toEqual([{ type: 'ready' }, { type: 'approval_response', id: 'r1', decision: 'approve' }]);
		});

		it('repeated Open Chat restores Reject focus without answering or replacing a pending request', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(approval) }));
			const reject = screen.getByRole('button', { name: 'Reject' });
			for (let i = 0; i < 2; i++) {
				screen.getByRole('button', { name: 'New chat' }).focus();
				act(() => fromHost({ type: 'focus_chat' }));
				expect(reject).toHaveFocus();
				expect(screen.getByLabelText('Message')).toBeDisabled();
				expect(screen.getAllByRole('group', { name: 'Approval needed' })).toHaveLength(1);
				expect(host.posted).toEqual([{ type: 'ready' }]);
			}
			await userEvent.keyboard('{Enter}');
			expect(host.posted.at(-1)).toEqual({ type: 'approval_response', id: 'r1', decision: 'reject' });
			act(() => fromHost({ type: 'focus_chat' }));
			expect(reject).toBeDisabled();
			expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
			expect(host.posted).toEqual([{ type: 'ready' }, { type: 'approval_response', id: 'r1', decision: 'reject' }]);
		});

		it('rejecting posts a reject', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(approval) }));
			await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
			expect(host.posted.at(-1)).toEqual({ type: 'approval_response', id: 'r1', decision: 'reject' });
		});

		const change = {
			kind: 'approval' as const,
			id: 'c1',
			callId: 'c1',
			title: 'Edit src/app.ts',
			path: 'src/app.ts',
			change: 'edit' as const,
			diff: { lines: [{ kind: 'remove' as const, text: 'a' }, { kind: 'add' as const, text: 'b' }], added: 1, removed: 1, omitted: 0 },
		};

		it('a snapshot taken while a change waits brings back the same diff, and the answer is posted once', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(change) }));
			expect(screen.getByRole('group', { name: 'The change' })).toBeInTheDocument();
			expect(screen.getByLabelText('Message')).toBeDisabled();
			// The same state arrives again, as when the tab is hidden and shown: the same card, still answerable.
			act(() => fromHost({ type: 'snapshot', state: waitingState(change) }));
			expect(screen.getAllByRole('group', { name: 'The change' })).toHaveLength(1);
			await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
			expect(host.posted.filter((m) => (m as { type: string }).type === 'approval_response')).toEqual([{ type: 'approval_response', id: 'c1', decision: 'approve' }]);
			act(() => fromHost({ type: 'state', state: panelState({}) }));
			expect(screen.queryByRole('group', { name: 'The change' })).not.toBeInTheDocument();
		});

		const commandPending = {
			kind: 'approval' as const,
			id: 'k1',
			callId: 'c1',
			title: 'Run: npm test',
			destination: { provider: 'openai-compatible' as const, host: 'gateway.example.com' },
			command: { text: 'npm test\n  --silent', timeoutSeconds: 60, folder: '/work/app' },
		};

		it('a snapshot taken while a command waits brings back the same command, the box stays off, and the answer is posted once', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(commandPending) }));
			expect(screen.getByLabelText('The command').textContent).toBe('npm test\n  --silent');
			expect(screen.getByLabelText('Message')).toBeDisabled();
			act(() => fromHost({ type: 'snapshot', state: waitingState(commandPending) }));
			expect(screen.getAllByLabelText('The command')).toHaveLength(1);
			await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
			expect(host.posted.filter((m) => (m as { type: string }).type === 'approval_response')).toEqual([{ type: 'approval_response', id: 'k1', decision: 'approve' }]);
			act(() => fromHost({ type: 'state', state: panelState({}) }));
			expect(screen.queryByLabelText('The command')).not.toBeInTheDocument();
			expect(screen.getByLabelText('Message')).toBeEnabled();
		});

		const question = { kind: 'question' as const, id: 'q1', callId: 'c1', question: 'Which?', options: ['staging'], shortened: false };

		it('a question card posts a picked suggestion as the answer', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(question) }));
			await userEvent.click(screen.getByRole('button', { name: 'staging' }));
			expect(host.posted.at(-1)).toEqual({ type: 'question_response', id: 'q1', answer: 'staging' });
		});

		it('a question card posts what the user typed', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(question) }));
			await userEvent.type(screen.getByLabelText('Your answer'), 'qa{Enter}');
			expect(host.posted.at(-1)).toEqual({ type: 'question_response', id: 'q1', answer: 'qa' });
		});

		it('declining a question posts the response without an answer', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(question) }));
			await userEvent.click(screen.getByRole('button', { name: "Don't answer" }));
			expect(host.posted.at(-1)).toEqual({ type: 'question_response', id: 'q1' });
		});

		it('a snapshot taken while waiting brings the card back, and a later state without it removes the card and re-enables the box', () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(approval) }));
			expect(screen.getByRole('group', { name: 'Approval needed' })).toBeInTheDocument();
			act(() => fromHost({ type: 'state', state: panelState({ transcript: [{ kind: 'tool', id: 'c1', name: 'read_file', summary: 'Read .env', state: 'done' }] }) }));
			expect(screen.queryByRole('group', { name: 'Approval needed' })).not.toBeInTheDocument();
			expect(screen.getByLabelText('Message')).toBeEnabled();
		});

		it('Stop is still available while waiting', async () => {
			const host = fakeHost();
			render(<App host={host} />);
			act(() => fromHost({ type: 'snapshot', state: waitingState(approval) }));
			await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
			expect(host.posted.at(-1)).toEqual({ type: 'stop' });
		});
	});
});

describe('App with a host that has no editor', () => {
	it('shows no attach chips, but offers the @ picker and the chosen-file chips when the host can search files', async () => {
		const host = fakeHost(undefined, { attachments: false, mentions: true, editorSetup: false });
		const { container } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ chips: [{ kind: 'file', path: 'a.ts', enabled: true, truncated: false }], mentions: ['src/b.ts'] }) }));
		expect(container.querySelector('.chips:not(.mentions)')).toBeNull();
		expect(screen.getByText('@src/b.ts')).toBeInTheDocument();
		await userEvent.type(screen.getByLabelText('Message'), 'look at @sr');
		await waitFor(() => expect(host.posted.some((m) => (m as { type: string }).type === 'mention_search')).toBe(true));
		act(() => fromHost({ type: 'mention_results', id: 1, paths: ['src/d.ts', 'src/c.ts'], incomplete: false }));
		await userEvent.click(await screen.findByText('src/c.ts'));
		expect(host.posted).toContainEqual({ type: 'mention_add', path: 'src/c.ts' });
	});

	it('shows no attach chips and no mention picker when the host can do neither', async () => {
		const host = fakeHost(undefined, { attachments: false, mentions: false, editorSetup: false });
		const { container } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ chips: [{ kind: 'file', path: 'a.ts', enabled: true, truncated: false }], mentions: ['src/b.ts'] }) }));
		expect(container.querySelector('.chips')).toBeNull();
		expect(screen.queryByText('@src/b.ts')).toBeNull();
		await userEvent.type(screen.getByLabelText('Message'), 'look at @sr');
		await new Promise((r) => setTimeout(r, 200));
		expect(host.posted.some((m) => (m as { type: string }).type === 'mention_search')).toBe(false);
	});

	it('offers the / picker and the skill chip when the host offers skills, and posts the choice and the removal', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.type(screen.getByLabelText('Message'), '/');
		await waitFor(() => expect(host.posted.some((m) => (m as { type: string }).type === 'skill_search')).toBe(true));
		const search = host.posted.filter((m) => (m as { type: string }).type === 'skill_search').at(-1) as { id: number; query: string };
		expect(search.query).toBe('');
		act(() => fromHost({ type: 'skill_results', id: search.id, skills: [{ name: 'alpha', description: 'Say hello' }] }));
		await userEvent.click(await screen.findByRole('option', { name: /alpha/ }));
		expect(host.posted).toContainEqual({ type: 'skill_add', name: 'alpha' });
		expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('/alpha ');
		act(() => fromHost({ type: 'state', state: panelState({ skill: { name: 'alpha' } }) }));
		expect(screen.getByRole('group', { name: 'Chosen skill' })).toHaveTextContent('/alpha');
		await userEvent.click(screen.getByRole('button', { name: 'Remove skill alpha' }));
		expect(host.posted.at(-1)).toEqual({ type: 'skill_remove' });
	});

	it('shows the reason the host gave when skills are off', async () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState() }));
		await userEvent.type(screen.getByLabelText('Message'), '/');
		await waitFor(() => expect(host.posted.some((m) => (m as { type: string }).type === 'skill_search')).toBe(true));
		const search = host.posted.filter((m) => (m as { type: string }).type === 'skill_search').at(-1) as { id: number };
		act(() => fromHost({ type: 'skill_results', id: search.id, skills: [], reason: 'Skills need a trusted workspace.' }));
		expect(await screen.findByText('Skills need a trusted workspace.')).toBeInTheDocument();
	});

	it('shows the chip of a skill the host kept, even after the view was shown again', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ skill: { name: 'beta' } }) }));
		expect(screen.getByRole('group', { name: 'Chosen skill' })).toHaveTextContent('/beta');
	});

	it('shows the skill on the sent message as a chip with a slash', () => {
		const host = fakeHost();
		render(<App host={host} />);
		act(() =>
			fromHost({
				type: 'snapshot',
				state: panelState({ transcript: [{ kind: 'message', message: { id: 'u1', role: 'user', content: 'go' }, attachments: [{ kind: 'skill', path: 'alpha', truncated: true }] }] }),
			})
		);
		expect(screen.getByText('/alpha (truncated)')).toBeInTheDocument();
	});

	it('shows no skill chip and no / picker when the host does not offer skills', async () => {
		const host = fakeHost(undefined, { skills: false });
		const { container } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ skill: { name: 'alpha' } }) }));
		expect(screen.queryByRole('group', { name: 'Chosen skill' })).toBeNull();
		expect(container.querySelector('.skills')).toBeNull();
		await userEvent.type(screen.getByLabelText('Message'), '/');
		await new Promise((r) => setTimeout(r, 200));
		expect(host.posted.some((m) => (m as { type: string }).type === 'skill_search')).toBe(false);
	});

	it('shows the attach chips when the host has an editor', () => {
		const host = fakeHost();
		const { container } = render(<App host={host} />);
		act(() => fromHost({ type: 'snapshot', state: panelState({ chips: [{ kind: 'file', path: 'a.ts', enabled: true, truncated: false }] }) }));
		expect(container.querySelector('.chips')).not.toBeNull();
	});
});
