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
import { mittrGatewayUrl, type MittrEnvironment } from './mittr-environment';
import type { MittrSession } from './mittr-session';
import type { SettingsPort } from './ports';

export type ResolvedProvider =
	| { ok: true; provider: LLMProvider; apiKey: string | undefined }
	| { ok: false; issue: SetupIssue }
	| { ok: false; error: string };

export interface ProviderFactoryDeps {
	settings: SettingsPort;
	keys: KeyStore;
	/** The Mittr sign-in. A host that cannot sign in (the terminal, the server) gives none, and `mittr` is never built. */
	mittr?: { session: MittrSession; environment: () => MittrEnvironment };
	fetch?: FetchFn;
	env?: EnvLike;
}

export const BASE_URL_SETTING: Record<KeyProviderId, string> = {
	anthropic: 'mittrCoder.anthropic.baseUrl',
	'openai-compatible': 'mittrCoder.openaiCompatible.baseUrl',
};

/**
 * The Mittr gateway speaks the OpenAI chat completions protocol at `<origin>/v1`. The token is asked for on every
 * request, and a 401 renews it once. Nothing here reads an API key or a base URL setting: the address is one of the
 * constants of the chosen environment, so the token cannot be sent anywhere else, and another provider's key is never
 * used as a fallback.
 */
async function resolveMittr(model: string, deps: ProviderFactoryDeps): Promise<ResolvedProvider> {
	const mittr = deps.mittr;
	if (!mittr || !(await mittr.session.status()).signedIn) {
		return { ok: false, issue: { kind: 'not_signed_in' } };
	}
	if (!model.trim()) {
		return { ok: false, issue: { kind: 'missing_model' } };
	}
	try {
		const environment = mittr.environment();
		const provider = createOpenAICompatibleProvider({
			baseUrl: mittrGatewayUrl(environment),
			apiKey: () => mittr.session.accessToken(),
			onUnauthorized: (rejected) => mittr.session.renewAfterRejection(rejected),
			env: {},
			fetch: mittr.session.apiFetch(environment, deps.fetch),
		});
		// The adapter removes the tokens its requests used from its own errors, so there is no key to redact here.
		return { ok: true, provider, apiKey: undefined };
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : String(error) };
	}
}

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
		return resolveMittr(model, deps);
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
