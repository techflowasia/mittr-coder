import { ProviderError, type ProviderErrorCategory } from '../errors';
import { redactSecret } from '../url';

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
export async function errorFromResponse(response: Response, vendor: string, apiKey: string | undefined): Promise<ProviderError> {
	let vendorMessage: string | undefined;
	try {
		const json = safeJson(await response.text());
		const message = json?.error?.message;
		if (typeof message === 'string' && message.trim()) {
			vendorMessage = message.trim();
		}
	} catch {
		// Body unreadable: fall back to the status alone.
	}
	const base = `${vendor} request failed (HTTP ${response.status})`;
	const message = redactSecret(vendorMessage ? `${base}: ${vendorMessage}` : `${base}.`, apiKey);
	return new ProviderError(categoryForStatus(response.status), message, { status: response.status });
}

/** Normalizes anything thrown while talking to a vendor, and redacts the API key from its message. */
export function toProviderError(error: unknown, vendor: string, apiKey: string | undefined): ProviderError {
	if (error instanceof ProviderError) {
		return new ProviderError(error.category, redactSecret(error.message, apiKey), { status: error.status });
	}
	const text = error instanceof Error ? error.message : String(error);
	// The raw error is deliberately not attached as `cause`: it may contain the API key and hosts log errors.
	return new ProviderError('network', redactSecret(`${vendor} request failed: ${text}`, apiKey));
}
