import { ConfigurationError } from './errors';
import { validateBaseUrl } from './url';

/** Read-only settings provided by the host (VS Code settings, a CLI config file, ...). */
export interface ConfigSource {
	get(key: string): string | undefined;
}

export type EnvLike = Record<string, string | undefined>;

/** A ConfigSource over environment variables; keys are variable names. */
export function envConfigSource(env: EnvLike = defaultEnv()): ConfigSource {
	return { get: (key) => env[key] };
}

function defaultEnv(): EnvLike {
	return globalThis.process?.env ?? {};
}

export interface ResolveBaseUrlOptions {
	/** Human-readable adapter name, used in the error message. */
	providerName: string;
	explicit?: string;
	config?: ConfigSource;
	/** Key looked up in `config`, for example "anthropic.baseUrl". */
	configKey: string;
	env?: EnvLike;
	envVarName: string;
	defaultUrl?: string;
}

/**
 * Resolves a base URL; the first non-blank value wins: explicit option, host config, environment
 * variable, built-in default. The chosen value is validated; an invalid value is an error, it does
 * not fall through to the next source.
 */
export function resolveBaseUrl(options: ResolveBaseUrlOptions): string {
	const env = options.env ?? defaultEnv();
	const candidates: Array<[label: string, value: string | undefined]> = [
		['explicit baseUrl option', options.explicit],
		[`config key "${options.configKey}"`, options.config?.get(options.configKey)],
		[`environment variable ${options.envVarName}`, env[options.envVarName]],
	];
	for (const [, value] of candidates) {
		const trimmed = value?.trim();
		if (trimmed) {
			return validateBaseUrl(trimmed);
		}
	}
	if (options.defaultUrl) {
		return validateBaseUrl(options.defaultUrl);
	}
	throw new ConfigurationError(
		`No base URL for ${options.providerName}. Checked: ${candidates.map(([label]) => label).join(', ')}.`
	);
}
