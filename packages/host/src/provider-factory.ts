import {
	ConfigurationError,
	createAnthropicProvider,
	createOpenAICompatibleProvider,
	type ConfigSource,
	type EnvLike,
	type FetchFn,
	type LLMProvider,
} from '@mittr/core';
import type { KeyProviderId, ProviderId, SetupIssue } from '@mittr/protocol';
import type { KeyStore } from './keys';
import type { SettingsPort } from './ports';

export type ResolvedProvider =
	| { ok: true; provider: LLMProvider; apiKey: string | undefined }
	| { ok: false; issue: SetupIssue }
	| { ok: false; error: string };

export interface ProviderFactoryDeps {
	settings: SettingsPort;
	keys: KeyStore;
	fetch?: FetchFn;
	env?: EnvLike;
}

export const BASE_URL_SETTING: Record<KeyProviderId, string> = {
	anthropic: 'mittrCoder.anthropic.baseUrl',
	'openai-compatible': 'mittrCoder.openaiCompatible.baseUrl',
};

/** The settings keys double as core ConfigSource keys (`anthropic.baseUrl`, `openaiCompatible.baseUrl`). */
export function settingsConfigSource(settings: SettingsPort): ConfigSource {
	return { get: (key) => settings.get(key) };
}

/**
 * Builds the provider for a turn, or says what setup is missing. Anthropic needs a key; the
 * OpenAI-compatible provider works without one (local servers). A model is always required.
 */
export async function resolveProvider(
	provider: ProviderId,
	model: string,
	deps: ProviderFactoryDeps
): Promise<ResolvedProvider> {
	if (provider === 'mittr') {
		// Replaced by the signed-in provider in task 4.1 of add-mittr-sign-in. Until then it is never built.
		return { ok: false, error: 'Signing in to Mittr is not available yet.' };
	}
	const apiKey = await deps.keys.get(provider);
	if (provider === 'anthropic' && !apiKey) {
		return { ok: false, issue: { kind: 'missing_key', provider } };
	}
	const config = settingsConfigSource(deps.settings);
	try {
		const built =
			provider === 'anthropic'
				? createAnthropicProvider({ apiKey: apiKey ?? '', config, env: deps.env, fetch: deps.fetch })
				: createOpenAICompatibleProvider({ apiKey, config, env: deps.env, fetch: deps.fetch });
		if (!model.trim()) {
			return { ok: false, issue: { kind: 'missing_model' } };
		}
		return { ok: true, provider: built, apiKey };
	} catch (error) {
		if (error instanceof ConfigurationError && error.message.startsWith('No base URL')) {
			return { ok: false, issue: { kind: 'missing_base_url', setting: BASE_URL_SETTING[provider] } };
		}
		return { ok: false, error: error instanceof Error ? error.message : String(error) };
	}
}
