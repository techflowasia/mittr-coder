import { resolveBaseUrl, type ConfigSource, type EnvLike } from '../config';
import { ConfigurationError, ProviderError } from '../errors';
import type { FetchFn } from '../fetch';
import type { HistoryMessage } from '@mittr/protocol';
import type { ChatRequest, LLMChunk, LLMProvider } from '../provider';
import { bodyChunks, parseSse } from '../sse';
import { hostOf } from '../url';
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

type AnthropicBlock = Record<string, unknown>;
interface AnthropicMessage {
	role: 'user' | 'assistant';
	content: string | AnthropicBlock[];
}

/**
 * Translates the conversation into the Messages API shape. Plain text messages stay plain strings so a
 * text-only request is unchanged. Tool calls become `tool_use` blocks; consecutive tool results (and a user
 * text that follows them) share one user message, which keeps roles alternating.
 */
export function toAnthropicMessages(history: HistoryMessage[]): AnthropicMessage[] {
	const out: AnthropicMessage[] = [];
	let resultsMessage: AnthropicBlock[] | undefined;
	for (const message of history) {
		if (message.role === 'tool') {
			const block: AnthropicBlock = { type: 'tool_result', tool_use_id: message.callId, content: message.content };
			if (!message.ok) {
				block.is_error = true;
			}
			if (resultsMessage) {
				resultsMessage.push(block);
			} else {
				resultsMessage = [block];
				out.push({ role: 'user', content: resultsMessage });
			}
			continue;
		}
		if (message.role === 'user') {
			if (resultsMessage) {
				resultsMessage.push({ type: 'text', text: message.content });
				resultsMessage = undefined;
			} else {
				out.push({ role: 'user', content: message.content });
			}
			continue;
		}
		resultsMessage = undefined;
		if (!message.toolCalls || message.toolCalls.length === 0) {
			out.push({ role: 'assistant', content: message.content });
			continue;
		}
		const blocks: AnthropicBlock[] = [];
		if (message.content.length > 0) {
			blocks.push({ type: 'text', text: message.content });
		}
		for (const call of message.toolCalls) {
			blocks.push({ type: 'tool_use', id: call.id, name: call.name, input: call.input ?? {} });
		}
		out.push({ role: 'assistant', content: blocks });
	}
	return out;
}

/** Joins the streamed fragments of one tool call's input. Unreadable input becomes `undefined`. */
function parseToolInput(json: string): unknown {
	if (json.trim() === '') {
		return {};
	}
	try {
		return JSON.parse(json);
	} catch {
		return undefined;
	}
}

/** Anthropic Messages API adapter (streaming, text and tool calls). Uses plain `fetch`, no SDK. */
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
		endpoint: hostOf(baseUrl),
		async *stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk> {
			try {
				const body: Record<string, unknown> = {
					model: request.model,
					max_tokens: maxTokens,
					messages: toAnthropicMessages(request.messages),
					stream: true,
				};
				if (request.system) {
					body.system = request.system;
				}
				if (request.tools && request.tools.length > 0) {
					body.tools = request.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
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

				// Tool calls being assembled, keyed by content block index.
				const open = new Map<number, { id: string; name: string; json: string }>();
				const finish = (index: number): LLMChunk | undefined => {
					const block = open.get(index);
					if (!block) {
						return undefined;
					}
					open.delete(index);
					return { type: 'tool_call', call: { id: block.id, name: block.name, input: parseToolInput(block.json) } };
				};
				for await (const event of parseSse(bodyChunks(response))) {
					const data = safeJson(event.data);
					if (!data || typeof data !== 'object') {
						continue;
					}
					const type = data.type ?? event.event;
					if (type === 'content_block_start') {
						const block = data.content_block;
						if (block?.type === 'tool_use' && typeof data.index === 'number') {
							open.set(data.index, { id: String(block.id ?? ''), name: String(block.name ?? ''), json: '' });
						}
					} else if (type === 'content_block_delta') {
						const delta = data.delta;
						if (delta?.type === 'text_delta' && typeof delta.text === 'string' && delta.text.length > 0) {
							yield { type: 'text', text: delta.text };
						} else if (delta?.type === 'input_json_delta' && typeof delta.partial_json === 'string') {
							const block = typeof data.index === 'number' ? open.get(data.index) : undefined;
							if (block) {
								block.json += delta.partial_json;
							}
						}
					} else if (type === 'content_block_stop') {
						const call = typeof data.index === 'number' ? finish(data.index) : undefined;
						if (call) {
							yield call;
						}
					} else if (type === 'message_stop') {
						// A call still open here was cut off; report it with whatever input could be read.
						for (const index of [...open.keys()]) {
							const call = finish(index);
							if (call) {
								yield call;
							}
						}
						yield { type: 'done' };
						return;
					} else if (type === 'error') {
						const message = typeof data.error?.message === 'string' ? data.error.message : 'unknown error';
						throw new ProviderError(categoryForVendorErrorType(data.error?.type), `Anthropic stream error: ${message}`);
					}
					// ping, message_start, message_delta, thinking deltas: nothing to report.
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
