import { resolveBaseUrl, type ConfigSource, type EnvLike } from '../config';
import { ProviderError } from '../errors';
import type { FetchFn } from '../fetch';
import type { ChatRequest, LLMChunk, LLMProvider } from '../provider';
import { bodyChunks, parseSse } from '../sse';
import { categoryForVendorErrorType, errorFromResponse, safeJson, toProviderError } from './http';

export interface OpenAICompatibleProviderOptions {
	/** Highest-priority base URL, including any `/v1` suffix. See resolveBaseUrl for the other sources. */
	baseUrl?: string;
	config?: ConfigSource;
	env?: EnvLike;
	/** Optional: local servers such as Ollama need none. */
	apiKey?: string;
	fetch?: FetchFn;
}

/**
 * Chat Completions adapter for OpenAI and compatible servers (Ollama, OpenRouter, ...), streaming and
 * text only. Uses plain `fetch`, no SDK. The base URL has no default and must come from a source.
 */
export function createOpenAICompatibleProvider(options: OpenAICompatibleProviderOptions = {}): LLMProvider {
	const apiKey = options.apiKey?.trim() ? options.apiKey : undefined;
	const baseUrl = resolveBaseUrl({
		providerName: 'OpenAI-compatible',
		explicit: options.baseUrl,
		config: options.config,
		configKey: 'openaiCompatible.baseUrl',
		env: options.env,
		envVarName: 'OPENAI_BASE_URL',
	});
	const fetchFn: FetchFn = options.fetch ?? ((input, init) => fetch(input, init));

	return {
		id: 'openai-compatible',
		async *stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk> {
			try {
				const messages: Array<{ role: string; content: string }> = [];
				if (request.system) {
					messages.push({ role: 'system', content: request.system });
				}
				for (const { role, content } of request.messages) {
					messages.push({ role, content });
				}
				const headers: Record<string, string> = {
					'content-type': 'application/json',
					accept: 'text/event-stream',
				};
				if (apiKey) {
					headers.authorization = `Bearer ${apiKey}`;
				}
				const response = await fetchFn(`${baseUrl}/chat/completions`, {
					method: 'POST',
					headers,
					body: JSON.stringify({ model: request.model, messages, stream: true }),
					signal,
				});
				if (!response.ok) {
					throw await errorFromResponse(response, 'OpenAI-compatible server', apiKey);
				}

				for await (const event of parseSse(bodyChunks(response))) {
					const data = event.data.trim();
					if (data === '[DONE]') {
						yield { type: 'done' };
						return;
					}
					const json = safeJson(data);
					if (!json || typeof json !== 'object') {
						continue;
					}
					if (json.error) {
						const message = typeof json.error.message === 'string' ? json.error.message : 'unknown error';
						throw new ProviderError(
							categoryForVendorErrorType(json.error.type ?? json.error.code),
							`OpenAI-compatible stream error: ${message}`
						);
					}
					// Some servers send chunks with no choices (usage) or a null content; skip those.
					const content = json.choices?.[0]?.delta?.content;
					if (typeof content === 'string' && content.length > 0) {
						yield { type: 'text', text: content };
					}
				}
				// Some servers close the stream cleanly without a [DONE] marker; that counts as completion.
				yield { type: 'done' };
			} catch (error) {
				if (signal.aborted) {
					return;
				}
				throw toProviderError(error, 'OpenAI-compatible server', apiKey);
			}
		},
	};
}
