import { resolveBaseUrl, type ConfigSource, type EnvLike } from '../config';
import { ConfigurationError, ProviderError } from '../errors';
import type { FetchFn } from '../fetch';
import type { ChatRequest, LLMChunk, LLMProvider } from '../provider';
import { bodyChunks, parseSse } from '../sse';
import { categoryForVendorErrorType, errorFromResponse, safeJson, toProviderError } from './http';

export const ANTHROPIC_DEFAULT_BASE_URL = 'https://api.anthropic.com';
export const ANTHROPIC_DEFAULT_API_VERSION = '2026-10-21';
export const ANTHROPIC_DEFAULT_MAX_TOKENS = 4096;

export interface AnthropicProviderOptions {
	apiKey: string;
	/** Highest-priority base URL. See resolveBaseUrl for the other sources. */
	baseUrl?: string;
	config?: ConfigSource;
	env?: EnvLike;
	fetch?: FetchFn;
	/** Required by the Messages API; defaults to ANTHROPIC_DEFAULT_MAX_TOKENS. */
	maxTokens?: number;
	apiVersion?: string;
}

/** Anthropic Messages API adapter (streaming, text only). Uses plain `fetch`, no SDK. */
export function createAnthropicProvider(options: AnthropicProviderOptions): LLMProvider {
	const apiKey = options.apiKey;
	if (!apiKey || !apiKey.trim()) {
		throw new ConfigurationError('An Anthropic API key is required.');
	}
	const resolvedBaseUrl = resolveBaseUrl({
		providerName: 'Anthropic',
		explicit: options.baseUrl,
		config: options.config,
		configKey: 'anthropic.baseUrl',
		env: options.env,
		envVarName: 'ANTHROPIC_BASE_URL',
		defaultUrl: ANTHROPIC_DEFAULT_BASE_URL,
	});
	// The adapter appends /v1/messages itself, so a base URL that already ends in /v1 would 404.
	const baseUrl = resolvedBaseUrl.replace(/\/v1$/, '');
	const fetchFn: FetchFn = options.fetch ?? ((input, init) => fetch(input, init));
	const maxTokens = options.maxTokens ?? ANTHROPIC_DEFAULT_MAX_TOKENS;
	const apiVersion = options.apiVersion ?? ANTHROPIC_DEFAULT_API_VERSION;

	return {
		id: 'anthropic',
		async *stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk> {
			try {
				const body: Record<string, unknown> = {
					model: request.model,
					max_tokens: maxTokens,
					messages: request.messages.map(({ role, content }) => ({ role, content })),
					stream: true,
				};
				if (request.system) {
					body.system = request.system;
				}
				const response = await fetchFn(`${baseUrl}/v1/messages`, {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						accept: 'text/event-stream',
						'x-api-key': apiKey,
						'anthropic-version': apiVersion,
					},
					body: JSON.stringify(body),
					signal,
				});
				if (!response.ok) {
					throw await errorFromResponse(response, 'Anthropic', apiKey);
				}

				for await (const event of parseSse(bodyChunks(response))) {
					const data = safeJson(event.data);
					if (!data || typeof data !== 'object') {
						continue;
					}
					const type = data.type ?? event.event;
					if (type === 'content_block_delta') {
						const delta = data.delta;
						if (delta?.type === 'text_delta' && typeof delta.text === 'string' && delta.text.length > 0) {
							yield { type: 'text', text: delta.text };
						}
					} else if (type === 'message_stop') {
						yield { type: 'done' };
						return;
					} else if (type === 'error') {
						const message = typeof data.error?.message === 'string' ? data.error.message : 'unknown error';
						throw new ProviderError(categoryForVendorErrorType(data.error?.type), `Anthropic stream error: ${message}`);
					}
					// ping, message_start, content_block_start/stop, message_delta, thinking deltas: nothing to report.
				}
				throw new ProviderError('network', 'Anthropic stream ended before message_stop.');
			} catch (error) {
				if (signal.aborted) {
					return;
				}
				throw toProviderError(error, 'Anthropic', apiKey);
			}
		},
	};
}
