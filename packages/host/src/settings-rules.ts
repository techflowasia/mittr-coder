import { SETTING_KEYS, type SettingKey, type SettingValue, type SettingsValues } from '@mittr/protocol';
import { isSimpleCommand } from './auto-approve';
import { MITTR_ENVIRONMENTS } from './mittr-environment';

/** Most pre-approved commands the page can store; the same limit `auto-approve` reads. */
export const SETTINGS_COMMAND_LIMIT = 50;
/** The smallest step limit. */
export const SETTINGS_MIN_STEPS = 1;
/** The smallest context window, in tokens. Kept equal to `MIN_CONTEXT_WINDOW` in `agent-config`. */
export const SETTINGS_MIN_CONTEXT_WINDOW = 4_000;
const BASE_URL_MAX = 2_000;

export type SettingCheck = { ok: true; value: SettingValue } | { ok: false; reason: string };

const refuse = (reason: string): SettingCheck => ({ ok: false, reason });
const accept = (value: SettingValue): SettingCheck => ({ ok: true, value });

/** The settings the page may change while a reply runs, because they only affect the next message. */
export const SETTINGS_OPEN_WHILE_RUNNING: readonly SettingKey[] = ['history.enabled', 'maxSteps', 'contextWindow'];

/** Whether a setting is refused while the assistant is replying: the model's address, the sign-in server, and what is approved. */
export function lockedWhileRunning(key: SettingKey): boolean {
	return !SETTINGS_OPEN_WHILE_RUNNING.includes(key);
}

function isLoopback(host: string): boolean {
	return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function checkBaseUrl(value: string): SettingCheck {
	const text = value.trim();
	if (text === '') {
		return accept('');
	}
	if (text.length > BASE_URL_MAX || /[\s\p{Cc}]/u.test(text)) {
		return refuse('The address must be a single line without spaces.');
	}
	let url: URL;
	try {
		url = new URL(text);
	} catch {
		return refuse('That is not a valid address. Use https://… (or http://localhost… for a model on this machine).');
	}
	if (url.username !== '' || url.password !== '') {
		return refuse('The address must not contain a user name or password.');
	}
	if (url.protocol === 'https:') {
		return accept(text);
	}
	if (url.protocol === 'http:' && isLoopback(url.hostname)) {
		return accept(text);
	}
	return refuse('Use https://, or http:// only for localhost.');
}

function checkWholeNumber(value: number, minimum: number, label: string): SettingCheck {
	if (!Number.isInteger(value)) {
		return refuse(`${label} must be a whole number.`);
	}
	if (value < minimum) {
		return refuse(`${label} must be at least ${minimum}.`);
	}
	return accept(value);
}

function checkCommands(value: string[]): SettingCheck {
	if (value.length > SETTINGS_COMMAND_LIMIT) {
		return refuse(`The list is full: at most ${SETTINGS_COMMAND_LIMIT} commands.`);
	}
	const seen = new Set<string>();
	for (const entry of value) {
		if (!isSimpleCommand(entry)) {
			return refuse(`"${String(entry).slice(0, 40)}" is not a simple command: one line of letters, digits, spaces and _ . / : = @ % + , - only, up to 200 characters.`);
		}
		if (seen.has(entry)) {
			return refuse(`"${entry}" is already in the list.`);
		}
		seen.add(entry);
	}
	return accept([...value]);
}

/**
 * Checks one value for one setting. The protocol parser has already checked the shape; this checks what the value
 * means. Nothing is rounded or corrected: a value is accepted as it is, or refused with a reason.
 */
export function checkSetting<K extends SettingKey>(key: K, value: unknown): SettingCheck {
	if (!(SETTING_KEYS as readonly string[]).includes(key)) {
		return refuse('That setting cannot be changed here.');
	}
	switch (key as SettingKey) {
		case 'mittr.environment':
			return typeof value === 'string' && (MITTR_ENVIRONMENTS as readonly string[]).includes(value) ? accept(value) : refuse(`Choose one of: ${MITTR_ENVIRONMENTS.join(', ')}.`);
		case 'anthropic.baseUrl':
		case 'openaiCompatible.baseUrl':
			return typeof value === 'string' ? checkBaseUrl(value) : refuse('The address must be text.');
		case 'history.enabled':
		case 'suggestions.enabled':
		case 'autoApprove.editFile':
		case 'autoApprove.createFile':
			return typeof value === 'boolean' ? accept(value) : refuse('Choose on or off.');
		case 'maxSteps':
			return typeof value === 'number' ? checkWholeNumber(value, SETTINGS_MIN_STEPS, 'The step limit') : refuse('The step limit must be a number.');
		case 'contextWindow':
			return typeof value === 'number' ? checkWholeNumber(value, SETTINGS_MIN_CONTEXT_WINDOW, 'The context window') : refuse('The context window must be a number.');
		case 'autoApprove.commands':
			return Array.isArray(value) && value.every((e) => typeof e === 'string') ? checkCommands(value as string[]) : refuse('The commands must be a list of text.');
	}
}

/**
 * True when the change lets the assistant act with less supervision or sends credentials somewhere else, so the user
 * must say yes first. Turning something off, removing a command and clearing an address never ask.
 */
export function needsConfirmation(key: SettingKey, previous: SettingValue | undefined, next: SettingValue): boolean {
	switch (key) {
		case 'autoApprove.editFile':
		case 'autoApprove.createFile':
			return next === true && previous !== true;
		case 'autoApprove.commands': {
			const before = Array.isArray(previous) ? previous : [];
			return Array.isArray(next) && next.some((entry) => !before.includes(entry));
		}
		case 'anthropic.baseUrl':
		case 'openaiCompatible.baseUrl':
			return typeof next === 'string' && next !== '' && next !== previous;
		case 'mittr.environment':
			return next !== previous;
		default:
			return false;
	}
}

const SETTING_LABELS: Record<SettingKey, string> = {
	'suggestions.enabled': 'Suggested next prompts',
	'mittr.environment': 'Mittr server',
	'anthropic.baseUrl': 'Anthropic address',
	'openaiCompatible.baseUrl': 'OpenAI-compatible address',
	'history.enabled': 'Saving conversations',
	maxSteps: 'Step limit',
	contextWindow: 'Context window',
	'autoApprove.editFile': 'Edit files without asking',
	'autoApprove.createFile': 'Create files without asking',
	'autoApprove.commands': 'Commands that run without asking',
};

export function settingLabel(key: SettingKey): string {
	return SETTING_LABELS[key];
}

function show(value: SettingValue | undefined): string {
	if (value === undefined || value === '') {
		return 'not set';
	}
	if (Array.isArray(value)) {
		return value.length === 0 ? 'none' : value.join(', ');
	}
	if (typeof value === 'boolean') {
		return value ? 'on' : 'off';
	}
	return String(value);
}

export interface ConfirmRequest {
	title: string;
	/** Old value, new value and what the change allows. Built here, from the key and the values only. */
	detail: string;
	/** The label of the button that agrees. */
	action: string;
}

/** The text of the dialog for a change that needs confirmation. Built from the key and the values, never from page text. */
export function confirmationFor(key: SettingKey, previous: SettingValue | undefined, next: SettingValue): ConfirmRequest {
	const base = `${settingLabel(key)}\nNow: ${show(previous)}\nNew: ${show(next)}\n\n`;
	switch (key) {
		case 'autoApprove.editFile':
			return { title: 'Allow edits without asking?', detail: `${base}The assistant will change files in your workspace without asking each time. Secret files stay protected, and edits can be undone.`, action: 'Allow' };
		case 'autoApprove.createFile':
			return { title: 'Allow new files without asking?', detail: `${base}The assistant will create files in your workspace without asking each time.`, action: 'Allow' };
		case 'autoApprove.commands':
			return { title: 'Run these commands without asking?', detail: `${base}A command that matches an entry exactly will run on your machine without asking.`, action: 'Allow' };
		case 'anthropic.baseUrl':
		case 'openaiCompatible.baseUrl':
			return { title: 'Send requests to this address?', detail: `${base}Your messages and your API key will be sent to this address.`, action: 'Use this address' };
		case 'mittr.environment':
			return { title: 'Use another Mittr server?', detail: `${base}A session from the current server will not work on the new one, so you will have to sign in again there.`, action: 'Change server' };
		default:
			return { title: 'Change this setting?', detail: base, action: 'Change' };
	}
}

/** The value of a setting in a `SettingsValues`, typed by key. */
export function valueOf<K extends SettingKey>(values: SettingsValues, key: K): SettingsValues[K] {
	return values[key];
}
