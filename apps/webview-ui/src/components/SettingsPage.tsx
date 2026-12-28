import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { ModelOption, ProviderId, ProviderStatus, SettingKey, SettingValue, SettingsView } from '@mittr/protocol';
import { ModelControls } from './ModelControls';
import { ArrowLeftIcon, CloseIcon, SignInIcon, SignOutIcon } from './icons';

export interface SettingsPageProps {
	view: SettingsView;
	/** A reply is running: the model, the addresses, the server and the permissions cannot change until it ends. */
	running: boolean;
	provider: ProviderId;
	model: string;
	recentModels: string[];
	mittrModels?: ModelOption[];
	/** The status of the `mittr` provider, for the Account group. */
	mittrStatus: ProviderStatus | undefined;
	onBack: () => void;
	onChange: (key: SettingKey, value: SettingValue) => void;
	onModelChange: (provider: ProviderId, model: string) => void;
	onSignIn: () => void;
	onSignOut: () => void;
	onOpen: (target: 'mcp' | 'all') => void;
}

type GroupId = 'account' | 'model' | 'permissions' | 'behavior' | 'advanced';

const GROUPS: Array<{ id: GroupId; label: string; terms: string }> = [
	{ id: 'account', label: 'Account', terms: 'account sign in sign out login mittr' },
	{ id: 'model', label: 'Model', terms: 'model provider base url address anthropic openai compatible' },
	{ id: 'permissions', label: 'Permissions', terms: 'permissions approve automatically edit create files commands' },
	{ id: 'behavior', label: 'Behavior', terms: 'behavior conversations history save step limit context window suggestions prompts' },
	{ id: 'advanced', label: 'Advanced', terms: 'advanced server environment mcp' },
];

/** Locked while a reply runs: the same keys the host refuses. */
const LOCKED_KEYS: ReadonlySet<SettingKey> = new Set(['suggestions.enabled', 'mittr.environment', 'anthropic.baseUrl', 'openaiCompatible.baseUrl', 'autoApprove.editFile', 'autoApprove.createFile', 'autoApprove.commands']);

const matches = (query: string, ...texts: string[]): boolean => {
	const needle = query.trim().toLowerCase();
	return needle === '' || texts.some((t) => t.toLowerCase().includes(needle));
};

interface RowShared {
	view: SettingsView;
	running: boolean;
	onChange: (key: SettingKey, value: SettingValue) => void;
}

/** The note a row shows: the reason a change was refused, that it was saved, and that a workspace overrides it. */
function RowNotes({ view, settingKey }: { view: SettingsView; settingKey: SettingKey }) {
	return (
		<>
			{view.overridden.includes(settingKey) && <div className="setting-note">This workspace sets its own value, so a change here does not apply in this window.</div>}
			{view.refused?.key === settingKey && (
				<div className="setting-error" role="alert">
					{view.refused.reason}
				</div>
			)}
			{view.saved?.key === settingKey && !view.refused && (
				<div className="setting-saved" role="status">
					Saved
				</div>
			)}
		</>
	);
}

function SwitchRow({ settingKey, label, hint, shared }: { settingKey: 'suggestions.enabled' | 'history.enabled' | 'autoApprove.editFile' | 'autoApprove.createFile'; label: string; hint: string; shared: RowShared }) {
	const { view, running, onChange } = shared;
	const locked = running && LOCKED_KEYS.has(settingKey);
	const id = `setting-${settingKey}`;
	return (
		<div className="setting-row">
			<div className="setting-line">
				<label htmlFor={id}>{label}</label>
				<input id={id} type="checkbox" role="switch" checked={view.values[settingKey]} disabled={locked} onChange={(e) => onChange(settingKey, e.target.checked)} />
			</div>
			<div className="setting-hint">{hint}</div>
			<RowNotes view={view} settingKey={settingKey} />
		</div>
	);
}

function NumberRow({ settingKey, label, hint, shared }: { settingKey: 'maxSteps' | 'contextWindow'; label: string; hint: string; shared: RowShared }) {
	const { view, onChange } = shared;
	const stored = view.values[settingKey];
	const [draft, setDraft] = useState(String(stored));
	const [local, setLocal] = useState<string | undefined>(undefined);
	useEffect(() => setDraft(String(stored)), [stored, view.saved?.seq]);
	const commit = () => {
		const text = draft.trim();
		const number = Number(text);
		if (text === '' || !Number.isFinite(number)) {
			setLocal('Enter a number.');
			setDraft(String(stored));
			return;
		}
		setLocal(undefined);
		if (number !== stored) {
			onChange(settingKey, number);
			setDraft(String(stored));
		}
	};
	const id = `setting-${settingKey}`;
	return (
		<div className="setting-row">
			<div className="setting-line">
				<label htmlFor={id}>{label}</label>
				<input
					id={id}
					type="number"
					inputMode="numeric"
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					onBlur={commit}
					onKeyDown={(e) => {
						if (e.key === 'Enter') {
							commit();
						}
					}}
				/>
			</div>
			<div className="setting-hint">{hint}</div>
			{local && (
				<div className="setting-error" role="alert">
					{local}
				</div>
			)}
			<RowNotes view={view} settingKey={settingKey} />
		</div>
	);
}

function TextRow({ settingKey, label, hint, placeholder, shared }: { settingKey: 'anthropic.baseUrl' | 'openaiCompatible.baseUrl'; label: string; hint: string; placeholder: string; shared: RowShared }) {
	const { view, running, onChange } = shared;
	const stored = view.values[settingKey];
	const [draft, setDraft] = useState(stored);
	useEffect(() => setDraft(stored), [stored, view.saved?.seq]);
	const locked = running && LOCKED_KEYS.has(settingKey);
	const commit = () => {
		if (draft.trim() !== stored) {
			onChange(settingKey, draft);
			setDraft(stored);
		}
	};
	const id = `setting-${settingKey}`;
	return (
		<div className="setting-row">
			<div className="setting-stack">
				<label htmlFor={id}>{label}</label>
				<input
					id={id}
					type="url"
					value={draft}
					placeholder={placeholder}
					disabled={locked}
					spellCheck={false}
					onChange={(e) => setDraft(e.target.value)}
					onBlur={commit}
					onKeyDown={(e) => {
						if (e.key === 'Enter') {
							commit();
						}
					}}
				/>
			</div>
			<div className="setting-hint">{hint}</div>
			<RowNotes view={view} settingKey={settingKey} />
		</div>
	);
}

function CommandsRow({ shared }: { shared: RowShared }) {
	const { view, running, onChange } = shared;
	const commands = view.values['autoApprove.commands'];
	const [draft, setDraft] = useState('');
	const locked = running && LOCKED_KEYS.has('autoApprove.commands');
	const add = () => {
		const text = draft.trim();
		if (text !== '') {
			onChange('autoApprove.commands', [...commands, text]);
			setDraft('');
		}
	};
	return (
		<div className="setting-row">
			<div className="setting-stack">
				<label htmlFor="setting-autoApprove.commands">Commands that run without asking</label>
				{commands.length === 0 ? (
					<div className="setting-hint">None. Every command asks first.</div>
				) : (
					<ul className="setting-commands" aria-label="Commands that run without asking">
						{commands.map((command) => (
							<li key={command}>
								<code>{command}</code>
								<button type="button" disabled={locked} aria-label={`Remove: ${command}`} title="Remove" onClick={() => onChange('autoApprove.commands', commands.filter((c) => c !== command))}>
									<CloseIcon />
								</button>
							</li>
						))}
					</ul>
				)}
				<div className="setting-add">
					<input
						id="setting-autoApprove.commands"
						type="text"
						value={draft}
						placeholder="npm test"
						disabled={locked}
						spellCheck={false}
						onChange={(e) => setDraft(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === 'Enter') {
								add();
							}
						}}
					/>
					<button type="button" disabled={locked || draft.trim() === ''} onClick={add}>
						Add
					</button>
				</div>
			</div>
			<div className="setting-hint">A command runs without asking only when it matches an entry exactly. One plain command per entry: no pipes, quotes or redirects.</div>
			<RowNotes view={view} settingKey="autoApprove.commands" />
		</div>
	);
}

function Group({ id, label, children }: { id: GroupId; label: string; children: ReactNode }) {
	return (
		<section className="settings-group" id={`settings-group-${id}`} aria-labelledby={`settings-heading-${id}`}>
			<h3 id={`settings-heading-${id}`}>{label}</h3>
			{children}
		</section>
	);
}

/**
 * Every setting, in place of the conversation. The page only shows what the host sends and asks for changes: it
 * cannot confirm, write or skip a check. A change applies at once; nothing here is a form to submit.
 */
export function SettingsPage(props: SettingsPageProps) {
	const { view, running, provider, model, recentModels, mittrModels, mittrStatus, onBack, onChange, onModelChange, onSignIn, onSignOut, onOpen } = props;
	const [query, setQuery] = useState('');
	const shared: RowShared = { view, running, onChange };

	// A group shows when the search matches its name or a row in it. Rows are matched by what they say on screen.
	const show = (group: GroupId, ...rows: string[]): boolean => {
		const g = GROUPS.find((x) => x.id === group)!;
		return matches(query, g.label, g.terms, ...rows);
	};
	const visible: Record<GroupId, boolean> = {
		account: show('account'),
		model: show('model'),
		permissions: show('permissions', 'edit files without asking', 'create files without asking', 'commands that run without asking'),
		behavior: show('behavior', 'save conversations', 'step limit', 'context window'),
		advanced: show('advanced', 'mittr server', 'mcp servers', 'all settings'),
	};
	const anyVisible = Object.values(visible).some(Boolean);

	const go = (id: GroupId) => {
		const el = document.getElementById(`settings-group-${id}`);
		if (el && typeof el.scrollIntoView === 'function') {
			el.scrollIntoView({ block: 'start' });
		}
	};
	const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
		if (e.key === 'Escape') {
			e.stopPropagation();
			onBack();
		}
	};

	return (
		<section className="settings" aria-label="Settings" onKeyDown={onKeyDown}>
			<div className="settings-head">
				<h2>Settings</h2>
				<button type="button" title="Back to the conversation" aria-label="Back" onClick={onBack}>
					<ArrowLeftIcon />
				</button>
			</div>
			<div className="settings-tools">
				<input type="search" aria-label="Search settings" placeholder="Search settings" value={query} onChange={(e) => setQuery(e.target.value)} />
				<nav className="settings-chips" aria-label="Setting groups">
					{GROUPS.filter((g) => visible[g.id]).map((g) => (
						<button key={g.id} type="button" onClick={() => go(g.id)}>
							{g.label}
						</button>
					))}
				</nav>
			</div>
			{running && <div className="setting-note">A reply is running. The model, addresses, server and permissions can be changed when it finishes.</div>}
			<div className="settings-body">
				{!anyVisible && <div className="settings-empty">No settings match “{query.trim()}”.</div>}

				{visible.account && (
					<Group id="account" label="Account">
						<div className="setting-row">
							{mittrStatus?.signedIn ? (
								<div className="setting-line">
									<span>{mittrStatus.displayName ? `Signed in as ${mittrStatus.displayName}` : 'Signed in to Mittr'}</span>
									<button type="button" disabled={running} title="Sign out" onClick={onSignOut}>
										<SignOutIcon />
										Sign out
									</button>
								</div>
							) : (
								<div className="setting-line">
									<span>Not signed in to Mittr</span>
									<button type="button" disabled={running} title="Sign in" onClick={onSignIn}>
										<SignInIcon />
										Sign in
									</button>
								</div>
							)}
						</div>
					</Group>
				)}

				{visible.model && (
					<Group id="model" label="Model">
						<div className="setting-row">
							<ModelControls provider={provider} model={model} recentModels={recentModels} {...(mittrModels ? { mittrModels } : {})} disabled={running} onChange={onModelChange} />
							<div className="setting-hint">The same choice as the one under the message box.</div>
						</div>
						{(provider === 'anthropic' || provider === 'openai-compatible') && (
							<TextRow
								settingKey={provider === 'anthropic' ? 'anthropic.baseUrl' : 'openaiCompatible.baseUrl'}
								label="Base URL"
								hint="Where messages and your API key are sent. Leave empty for the provider's own address. Use https, or http for localhost only."
								placeholder={provider === 'anthropic' ? 'https://api.anthropic.com' : 'https://example.com/v1'}
								shared={shared}
							/>
						)}
					</Group>
				)}

				{visible.permissions && (
					<Group id="permissions" label="Permissions">
						{!view.trusted && <div className="setting-note">This workspace is not trusted, so nothing is approved in advance whatever these say.</div>}
						<SwitchRow settingKey="autoApprove.editFile" label="Edit files without asking" hint="Changes to files in this workspace are made without asking. Secret files stay protected, and a reply can be undone." shared={shared} />
						<SwitchRow settingKey="autoApprove.createFile" label="Create files without asking" hint="New files in this workspace are created without asking." shared={shared} />
						<CommandsRow shared={shared} />
					</Group>
				)}

				{visible.behavior && (
					<Group id="behavior" label="Behavior">
						<SwitchRow settingKey="suggestions.enabled" label="Suggested next prompts" hint="On by default while you are signed in to Mittr; off when signed out. Turning it off keeps it off, even after sign-in. Uses one extra request per completed reply, sending your latest message and the latest reply to the same provider and model as the chat. Choose a prompt to edit before sending." shared={shared} />
						<SwitchRow settingKey="history.enabled" label="Save conversations" hint="Keeps conversations of this workspace so you can open them from History." shared={shared} />
						<NumberRow settingKey="maxSteps" label="Step limit" hint="Most requests to the model for one message. At least 1." shared={shared} />
						<NumberRow settingKey="contextWindow" label="Context window (tokens)" hint="How much of the conversation is sent before older parts are condensed. At least 4000." shared={shared} />
					</Group>
				)}

				{visible.advanced && (
					<Group id="advanced" label="Advanced">
						<div className="setting-row">
							<div className="setting-line">
								<label htmlFor="setting-mittr.environment">Mittr server</label>
								<select id="setting-mittr.environment" value={view.values['mittr.environment']} disabled={running} onChange={(e) => onChange('mittr.environment', e.target.value)}>
									<option value="prod">prod</option>
									<option value="dev">dev</option>
									<option value="local">local</option>
								</select>
							</div>
							<div className="setting-hint">Where you sign in. Changing it asks first, and you sign in again on the new one.</div>
							<RowNotes view={view} settingKey="mittr.environment" />
						</div>
						<div className="setting-row">
							<div className="setting-line">
								<span>MCP servers</span>
								<button type="button" title="Open the MCP servers setting in the editor" onClick={() => onOpen('mcp')}>
									Manage
								</button>
							</div>
							{view.mcp.names.length === 0 ? (
								<div className="setting-hint">None listed.</div>
							) : (
								<ul className="setting-commands" aria-label="MCP servers">
									{view.mcp.names.map((name) => (
										<li key={name}>
											<code>{name}</code>
										</li>
									))}
								</ul>
							)}
							{view.mcp.invalid > 0 && <div className="setting-note">{view.mcp.invalid === 1 ? '1 entry is not valid and is ignored.' : `${view.mcp.invalid} entries are not valid and are ignored.`}</div>}
							<div className="setting-hint">Each server is a program that runs on this machine, so it is edited only in the editor's settings.</div>
						</div>
						<div className="setting-row">
							<button type="button" title="Open every Mittr Code setting in the editor" onClick={() => onOpen('all')}>
								Open all settings in the editor
							</button>
						</div>
					</Group>
				)}
			</div>
		</section>
	);
}
