import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { HostToWebview } from '@mittr/protocol';
import { Chips } from './components/Chips';
import { AutoApproveBar } from './components/AutoApproveBar';
import { CheckpointBar } from './components/CheckpointBar';
import { Composer, type MentionResults, type SkillResults } from './components/Composer';
import { HistoryList } from './components/HistoryList';
import { MentionChips } from './components/MentionChips';
import { MessageList } from './components/MessageList';
import { MittrAccount } from './components/MittrAccount';
import { ModelControls } from './components/ModelControls';
import { ModePicker } from './components/ModePicker';
import { SetupBanner } from './components/SetupBanner';
import { SignInGate } from './components/SignInGate';
import { SkillChip } from './components/SkillChip';
import { SettingsPage } from './components/SettingsPage';
import { SuggestionBar } from './components/SuggestionBar';
import { HistoryIcon, SettingsIcon } from './components/icons';
import { AddIcon } from './components/icons';
import type { HostApi } from './host';
import { reduce } from './state';

function isHostMessage(data: unknown): data is HostToWebview {
	return typeof data === 'object' && data !== null && typeof (data as { type?: unknown }).type === 'string';
}

function savedDraft(host: HostApi): string {
	const saved = host.getState() as { draft?: unknown } | undefined;
	return typeof saved?.draft === 'string' ? saved.draft : '';
}

export function App({ host }: { host: HostApi }) {
	const [draft, setDraft] = useState(() => savedDraft(host));
	// Suggestions and the host's quick actions both fill the box through here. Their ids are kept apart: a suggestion's
	// is negative and counts down, a host fill keeps the host's id, so neither can be mistaken for the other.
	const [insertDraft, setInsertDraft] = useState<{ id: number; text: string }>();
	/** The newest host fill handled, so a repeated or older `fill_draft` is ignored. */
	const lastHostFill = useRef(-1);
	const [dismissedSuggestions, setDismissedSuggestions] = useState<string>();
	const [state, dispatch] = useReducer(reduce, undefined);
	useEffect(() => { if (!state?.suggestions?.length) { setDismissedSuggestions(undefined); } }, [state?.suggestions]);
	const [mentionResults, setMentionResults] = useState<MentionResults | undefined>(undefined);
	const [skillResults, setSkillResults] = useState<SkillResults | undefined>(undefined);
	// Grows each time the editor reveals the chat, so a waiting approval can take focus back to Reject.
	const [focusRequest, setFocusRequest] = useState(0);

	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			if (isHostMessage(e.data)) {
				if (e.data.type === 'mention_results') {
					setMentionResults({ id: e.data.id, paths: e.data.paths, incomplete: e.data.incomplete });
				}
				if (e.data.type === 'skill_results') {
					setSkillResults({ id: e.data.id, skills: e.data.skills, ...(typeof e.data.reason === 'string' ? { reason: e.data.reason } : {}) });
				}
				if (e.data.type === 'focus_chat') {
					setFocusRequest((n) => n + 1);
				}
				if (e.data.type === 'fill_draft') {
					const { id, text } = e.data;
					if (Number.isInteger(id) && id > lastHostFill.current && typeof text === 'string') {
						lastHostFill.current = id;
						setInsertDraft({ id, text });
					}
				}
				dispatch(e.data);
			}
		};
		window.addEventListener('message', onMessage);
		host.post({ type: 'ready' });
		return () => window.removeEventListener('message', onMessage);
	}, [host]);

	// Only a host fill (a non-negative id) is answered; a suggestion is the page's own.
	const onInserted = useCallback((id: number, applied: boolean) => {
		if (id >= 0) {
			host.post({ type: 'draft_fill_result', id, applied });
		}
	}, [host]);

	const mittrStatus = state?.providers.find((p) => p.provider === 'mittr');
	// Mittr chosen in the editor and nobody signed in: the only thing to do is log in, so that is all the panel shows.
	const gated = !!state && host.features.editorSetup && state.provider === 'mittr' && mittrStatus?.signedIn === false;
	// With only the sign-in shown there is no message box, so a host fill is answered as not applied.
	useEffect(() => {
		if (gated && insertDraft && insertDraft.id >= 0) {
			onInserted(insertDraft.id, false);
			setInsertDraft(undefined);
		}
	}, [gated, insertDraft, onInserted]);

	if (!state) {
		return <div className="loading">Loading…</div>;
	}

	if (gated) {
		return (
			<div className="app">
				<SignInGate onSignIn={() => host.post({ type: 'sign_in' })} />
			</div>
		);
	}

	return (
		<div className="app">
			<header className="topbar">
				<h1>Mittr Code</h1>
				<div className="topbar-actions">
					{host.features.settings && (
						<button type="button" title={state.settings ? 'Close settings' : 'Settings'} aria-label="Settings" aria-pressed={state.settings !== undefined} onClick={() => host.post({ type: state.settings ? 'settings_hide' : 'settings_show' })}>
							<SettingsIcon />
						</button>
					)}
					<button type="button" title={state.history ? 'Close conversation history' : 'Show saved conversations'} aria-label="History" aria-pressed={state.history !== undefined} onClick={() => host.post({ type: state.history ? 'history_hide' : 'history_show' })}>
						<HistoryIcon />
					</button>
					<button type="button" title="Start a new conversation" aria-label="New chat" onClick={() => host.post({ type: 'new_chat' })}>
						<AddIcon />
					</button>
				</div>
			</header>
			{state.settings ? (
				<SettingsPage
					view={state.settings}
					running={state.running}
					provider={state.provider}
					model={state.model}
					recentModels={state.recentModels}
					{...(mittrStatus?.signedIn && state.mittrModels ? { mittrModels: state.mittrModels } : {})}
					mittrStatus={mittrStatus}
					onBack={() => host.post({ type: 'settings_hide' })}
					onChange={(key, value) => host.post({ type: 'set_setting', key, value })}
					onModelChange={(provider, model) => host.post({ type: 'set_model', provider, model })}
					onSignIn={() => host.post({ type: 'sign_in' })}
					onSignOut={() => host.post({ type: 'sign_out' })}
					onOpen={(target) => host.post({ type: 'settings_open', target })}
				/>
			) : state.history ? (
				<HistoryList
					view={state.history}
					running={state.running}
					onBack={() => host.post({ type: 'history_hide' })}
					onOpen={(id) => host.post({ type: 'history_open', id })}
					onDelete={(id) => host.post({ type: 'history_delete', id })}
					onDeleteAll={() => host.post({ type: 'history_delete_all' })}
				/>
			) : (
			<MessageList
				items={state.transcript}
				running={state.running}
				pending={state.pending}
				focusRequest={focusRequest}
				onApprove={(id) => host.post({ type: 'approval_response', id, decision: 'approve' })}
				onReject={(id) => host.post({ type: 'approval_response', id, decision: 'reject' })}
				onAnswer={(id, answer) => host.post(answer === undefined ? { type: 'question_response', id } : { type: 'question_response', id, answer })}
			/>
			)}
			<SetupBanner
				issue={state.setupIssue}
				editorSetup={host.features.editorSetup}
				onSetKey={(provider) => host.post({ type: 'fix_setup', action: 'set_key', provider })}
				onSignIn={() => host.post({ type: 'sign_in' })}
				onOpenSettings={() => host.post({ type: 'fix_setup', action: 'open_settings' })}
			/>
			<footer className="footer">
				{host.features.editorSetup && state.provider === 'mittr' && (
					<MittrAccount
						status={mittrStatus}
						disabled={state.running}
						onSignOut={() => host.post({ type: 'sign_out' })}
					/>
				)}
				{state.autoApprove && <AutoApproveBar state={state.autoApprove} onPause={(paused) => host.post({ type: 'auto_approve', paused })} />}
				{state.checkpoint && !state.running && <CheckpointBar checkpoint={state.checkpoint} onUndo={(id) => host.post({ type: 'undo_changes', id })} />}
				{host.features.attachments && (
					<Chips
						chips={state.chips}
						notice={state.contextNotice}
						onToggle={(fileEnabled, selectionEnabled) =>
							host.post({ type: 'set_attachments', fileEnabled, selectionEnabled })
						}
						onRemovePinned={(kind) => host.post({ type: 'pinned_remove', kind })}
					/>
				)}
				{host.features.mentions && <MentionChips paths={state.mentions} onRemove={(path) => host.post({ type: 'mention_remove', path })} />}
				{host.features.skills && <SkillChip skill={state.skill} onRemove={() => host.post({ type: 'skill_remove' })} />}
				{host.features.editorSetup && state.suggestions?.length && draft === '' && !state.running && !state.pending && !state.history && !state.settings && dismissedSuggestions !== JSON.stringify(state.suggestions) ? (
					<SuggestionBar suggestions={state.suggestions}
						onChoose={(text) => setInsertDraft((previous) => ({ id: Math.min(previous?.id ?? 0, 0) - 1, text }))}
						onDismiss={() => { setDismissedSuggestions(JSON.stringify(state.suggestions)); host.post({ type: 'suggestions_clear' }); }} />
				) : null}
				<Composer
					insertDraft={insertDraft}
					onInserted={onInserted}
					onEdit={() => {
						setDismissedSuggestions(JSON.stringify(state.suggestions));
						if (host.features.editorSetup) { host.post({ type: 'suggestions_clear' }); }
					}}
					modePicker={
						<>
							<ModePicker mode={state.mode} disabled={state.running} onChange={(mode) => host.post({ type: 'set_mode', mode })} />
							<ModelControls
								provider={state.provider}
								model={state.model}
								recentModels={state.recentModels}
								{...(mittrStatus?.signedIn && state.mittrModels ? { mittrModels: state.mittrModels } : {})}
								disabled={state.running}
								onChange={(provider, model) => host.post({ type: 'set_model', provider, model })}
							/>
						</>
					}
					running={state.running}
					waiting={state.pending !== undefined}
					initialDraft={savedDraft(host)}
					onDraft={(draft) => {
						setDraft(draft);
						host.setState({ draft });
					}}
					onSend={(text) => host.post({ type: 'send', text })}
					onStop={() => host.post({ type: 'stop' })}
					{...(host.features.mentions
						? {
								onMentionSearch: (id: number, query: string) => host.post({ type: 'mention_search', id, query }),
								onMentionChoose: (path: string) => host.post({ type: 'mention_add', path }),
							}
						: {})}
					mentionResults={mentionResults}
					{...(host.features.skills
						? {
								onSkillSearch: (id: number, query: string) => host.post({ type: 'skill_search', id, query }),
								onSkillChoose: (name: string) => host.post({ type: 'skill_add', name }),
							}
						: {})}
					skillResults={skillResults}
				/>
			</footer>
		</div>
	);
}
