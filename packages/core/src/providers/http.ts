import { ProviderError, type ProviderErrorCategory } from '../errors';
import { redactSecret } from '../url';

/** One secret, none, or every secret a request used. A session token can change during a turn, so all are removed. */
export type Secrets = string | undefined | ReadonlyArray<string | undefined>;

/** Removes every secret from text. Longer secrets go first so one that contains another is removed whole. */
export function redactAll(text: string, secrets: Secrets): string {
	const list = typeof secrets === 'string' || secrets === undefined ? [secrets] : secrets;
	return list
		.filter((secret): secret is string => typeof secret === 'string' && secret.length > 0)
		.sort((a, b) => b.length - a.length)
		.reduce((result, secret) => redactSecret(result, secret), text);
}

/** Categories for the Mittr gateway's own error codes. They win over the status, which can be anything non-2xx. */
export function categoryForGatewayCode(code: unknown): ProviderErrorCategory | undefined {
	switch (code) {
		case 'llm_quota_exhausted':
			return 'rate_limit';
		case 'desktop_entitlement_required':
			return 'authentication';
		default:
			return undefined;
	}
}

/** Milliseconds a service asked callers to wait: `retry-after-ms`, else `retry-after` as seconds or an HTTP date. */
export function retryAfterMs(headers: Headers, now: () => number = Date.now): number | undefined {
	const ms = Number(headers.get('retry-after-ms'));
	if (headers.get('retry-after-ms') !== null && Number.isFinite(ms) && ms >= 0) {
		return Math.round(ms);
	}
	const raw = headers.get('retry-after');
	if (raw === null || raw.trim() === '') {
		return undefined;
	}
	const seconds = Number(raw);
	if (Number.isFinite(seconds) && seconds >= 0) {
		return Math.round(seconds * 1000);
	}
	const date = Date.parse(raw);
	return Number.isNaN(date) ? undefined : Math.max(0, date - now());
}

export function categoryForStatus(status: number): ProviderErrorCategory {
	if (status === 401 || status === 403) {
		return 'authentication';
	}
	if (status === 429) {
		return 'rate_limit';
	}
	if (status >= 400 && status < 500) {
		return 'invalid_request';
	}
	if (status >= 500 && status < 600) {
		return 'server';
	}
	return 'unknown';
}

/** Maps a vendor's own error type name (from an HTTP body or an in-stream error) to a category. */
export function categoryForVendorErrorType(type: unknown): ProviderErrorCategory {
	if (typeof type !== 'string') {
		return 'unknown';
	}
	const t = type.toLowerCase();
	if (t.includes('auth') || t.includes('permission') || t.includes('api_key')) {
		return 'authentication';
	}
	if (t.includes('rate_limit') || t.includes('rate-limit')) {
		return 'rate_limit';
	}
	if (t.includes('invalid_request') || t.includes('not_found') || t.includes('too_large') || t.includes('billing')) {
		return 'invalid_request';
	}
	if (t.includes('overloaded') || t.includes('api_error') || t.includes('server') || t.includes('timeout')) {
		return 'server';
	}
	return 'unknown';
}

export function safeJson(text: string): any {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

/** Builds a ProviderError from a non-2xx response. Uses the vendor's JSON message when present. */
export async function errorFromResponse(response: Response, vendor: string, secrets: Secrets): Promise<ProviderError> {
	let vendorMessage: string | undefined;
	let code: string | undefined;
	try {
		const json = safeJson(await response.text());
		const message = json?.error?.message;
		if (typeof message === 'string' && message.trim()) {
			vendorMessage = message.trim();
		}
		if (typeof json?.error?.code === 'string' && json.error.code) {
			code = json.error.code;
		}
	} catch {
		// Body unreadable: fall back to the status alone.
	}
	const base = `${vendor} request failed (HTTP ${response.status})`;
	const message = redactAll(vendorMessage ? `${base}: ${vendorMessage}` : `${base}.`, secrets);
	return new ProviderError(categoryForGatewayCode(code) ?? categoryForStatus(response.status), message, {
		status: response.status,
		code,
		retryAfterMs: retryAfterMs(response.headers),
	});
}

/** Normalizes anything thrown while talking to a vendor, and redacts every secret the request used from its message. */
export function toProviderError(error: unknown, vendor: string, secrets: Secrets): ProviderError {
	if (error instanceof ProviderError) {
		return new ProviderError(error.category, redactAll(error.message, secrets), {
			status: error.status,
			code: error.code,
			retryAfterMs: error.retryAfterMs,
		});
	}
	const text = error instanceof Error ? error.message : String(error);
	// The raw error is deliberately not attached as `cause`: it may contain the API key and hosts log errors.
	return new ProviderError('network', redactAll(`${vendor} request failed: ${text}`, secrets));
}
