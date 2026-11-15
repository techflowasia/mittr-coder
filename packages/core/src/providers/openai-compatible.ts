import { resolveBaseUrl, type ConfigSource, type EnvLike } from '../config';
import { ProviderError } from '../errors';
import type { FetchFn } from '../fetch';
import type { HistoryMessage } from '@mittr/protocol';
import type { ChatRequest, LLMChunk, LLMProvider } from '../provider';
import { bodyChunks, parseSse } from '../sse';
import { hostOf } from '../url';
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

interface OpenAIMessage {
	role: 'system' | 'user' | 'assistant' | 'tool';
	content: string | null;
	tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
	tool_call_id?: string;
}

/**
 * Translates the conversation into Chat Completions messages. Text messages are unchanged. An assistant
 * message with calls carries `tool_calls` (and null content when it has no text); each result is its own
 * `tool` message. This format has no error flag, so a failed result's text starts with `Error: `.
 */
export function toOpenAIMessages(system: string | undefined, history: HistoryMessage[]): OpenAIMessage[] {
	const out: OpenAIMessage[] = [];
	if (system) {
		out.push({ role: 'system', content: system });
	}
	for (const message of history) {
		if (message.role === 'tool') {
			out.push({ role: 'tool', tool_call_id: message.callId, content: message.ok ? message.content : `Error: ${message.content}` });
		} else if (message.role === 'assistant' && message.toolCalls && message.toolCalls.length > 0) {
			out.push({
				role: 'assistant',
				content: message.content.length > 0 ? message.content : null,
				tool_calls: message.toolCalls.map((call) => ({
					id: call.id,
					type: 'function',
					function: { name: call.name, arguments: JSON.stringify(call.input ?? {}) },
				})),
			});
		} else {
			out.push({ role: message.role, content: message.content });
		}
	}
	return out;
}

/** Joins the streamed fragments of one call's arguments. Unreadable arguments become `undefined`. */
function parseToolArguments(json: string): unknown {
	if (json.trim() === '') {
		return {};
	}
	try {
		return JSON.parse(json);
	} catch {
		return undefined;
	}
}

/**
 * Chat Completions adapter for OpenAI and compatible servers (Ollama, OpenRouter, ...), streaming, text and
 * tool calls. Uses plain `fetch`, no SDK. The base URL has no default and must come from a source.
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
		endpoint: hostOf(baseUrl),
		async *stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<LLMChunk> {
			try {
				const messages = toOpenAIMessages(request.system, request.messages);
				const headers: Record<string, string> = {
					'content-type': 'application/json',
					accept: 'text/event-stream',
				};
				if (apiKey) {
					headers.authorization = `Bearer ${apiKey}`;
				}
				const requestBody: Record<string, unknown> = { model: request.model, messages, stream: true };
				if (request.tools && request.tools.length > 0) {
					requestBody.tools = request.tools.map((t) => ({
						type: 'function',
						function: { name: t.name, description: t.description, parameters: t.inputSchema },
					}));
				}
				const response = await fetchFn(`${baseUrl}/chat/completions`, {
					method: 'POST',
					headers,
					body: JSON.stringify(requestBody),
					signal,
				});
				if (!response.ok) {
					throw await errorFromResponse(response, 'OpenAI-compatible server', apiKey);
				}

				// Tool calls being assembled, keyed by the call's index within the reply.
				const open = new Map<number, { id: string; name: string; args: string }>();
				const flush = function* (): Generator<LLMChunk> {
					for (const index of [...open.keys()].sort((a, b) => a - b)) {
						const call = open.get(index)!;
						yield { type: 'tool_call', call: { id: call.id, name: call.name, input: parseToolArguments(call.args) } };
					}
					open.clear();
				};
				for await (const event of parseSse(bodyChunks(response))) {
					const data = event.data.trim();
					if (data === '[DONE]') {
						yield* flush();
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
					const choice = json.choices?.[0];
					const content = choice?.delta?.content;
					if (typeof content === 'string' && content.length > 0) {
						yield { type: 'text', text: content };
					}
					const fragments = choice?.delta?.tool_calls;
					if (Array.isArray(fragments)) {
						for (const fragment of fragments) {
							const index = typeof fragment?.index === 'number' ? fragment.index : 0;
							const call = open.get(index) ?? { id: '', name: '', args: '' };
							if (typeof fragment?.id === 'string' && fragment.id) {
								call.id = fragment.id;
							}
							if (typeof fragment?.function?.name === 'string') {
								call.name += fragment.function.name;
							}
							if (typeof fragment?.function?.arguments === 'string') {
								call.args += fragment.function.arguments;
							}
							open.set(index, call);
						}
					}
					if (choice?.finish_reason) {
						yield* flush();
					}
				}
				// Some servers close the stream cleanly without a [DONE] marker; that counts as completion.
				yield* flush();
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
