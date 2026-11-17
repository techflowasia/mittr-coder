import type { Inspected } from '../auto-approve';
import type { SettingsPort } from '../ports';
import type { ProviderId } from '@mittr/protocol';
import { readOwnedFile } from './files';

/** The user's settings file as parsed JSON. Only ever read: nothing here writes it. */
export type ConfigData = Record<string, unknown>;

export type ConfigResult = { ok: true; data: ConfigData; exists: boolean } | { ok: false; message: string };

/** Reads the configuration file. A missing file is fine (defaults); one that is unsafe or is not valid is refused. */
export function loadConfig(file: string, uid?: number): ConfigResult {
	const read = readOwnedFile(file, uid);
	if (!read.ok) {
		return read.reason === 'missing' ? { ok: true, data: {}, exists: false } : { ok: false, message: read.message };
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(read.text);
	} catch {
		return { ok: false, message: `${file} is not valid JSON.` };
	}
	if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
		return { ok: false, message: `${file} must hold a JSON object.` };
	}
	return { ok: true, data: parsed as ConfigData, exists: true };
}

/** The value at a dotted path such as `anthropic.baseUrl`. */
export function lookup(data: ConfigData, dotted: string): unknown {
	let current: unknown = data;
	for (const part of dotted.split('.')) {
		if (typeof current !== 'object' || current === null || Array.isArray(current)) {
			return undefined;
		}
		current = (current as Record<string, unknown>)[part];
	}
	return current;
}

/**
 * Shaped like the editor's `inspect`, so the readers the extension uses (auto-approve, MCP servers) apply
 * unchanged: everything in the file counts as the user's own level, and nothing else exists.
 */
export function inspectFrom(data: ConfigData): (key: string) => Inspected | undefined {
	return (key) => {
		const value = lookup(data, key);
		return value === undefined ? undefined : { globalValue: value };
	};
}

/** The flags that override the file for one run. */
export interface Overrides {
	provider?: ProviderId;
	model?: string;
}

/** Settings as the host reads them: text and numbers by key, with a wrong type counting as unset. */
export function settingsFrom(data: ConfigData, overrides: Overrides = {}): SettingsPort {
	const text = (key: string): string | undefined => {
		const value = key === 'provider' && overrides.provider ? overrides.provider : key === 'model' && overrides.model ? overrides.model : lookup(data, key);
		return typeof value === 'string' && value.trim() !== '' ? value : undefined;
	};
	return {
		get: text,
		getNumber: (key) => {
			const value = lookup(data, key);
			return typeof value === 'number' ? value : undefined;
		},
	};
}

/** Whether saving conversations is on (it is unless the file says `history.enabled: false`). */
export function historyEnabled(data: ConfigData): boolean {
	return lookup(data, 'history.enabled') !== false;
}

/** The name of the variable that holds the key for an OpenAI-compatible server. */
export function openAiKeyVariable(data: ConfigData): string {
	const name = lookup(data, 'openaiCompatible.apiKeyEnv');
	return typeof name === 'string' && /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name) ? name : 'OPENAI_API_KEY';
}
