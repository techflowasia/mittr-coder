import { ConfigurationError } from './errors';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Validates a base URL and returns it trimmed, without a trailing slash.
 * HTTPS is required, except for loopback hosts, so an API key is never sent in clear text to a remote host.
 */
export function validateBaseUrl(raw: string): string {
	const trimmed = raw.trim();
	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		throw new ConfigurationError('Base URL is not a valid URL.');
	}
	const isHttps = url.protocol === 'https:';
	const isLoopbackHttp = url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname);
	if (!isHttps && !isLoopbackHttp) {
		throw new ConfigurationError(
			`Base URL must use HTTPS (HTTP is allowed only for localhost). Got ${url.protocol}//${url.hostname}.`
		);
	}
	return trimmed.replace(/\/+$/, '');
}

/** Replaces every occurrence of a secret in text, so it cannot leak through error messages. */
export function redactSecret(text: string, secret: string | undefined): string {
	if (!secret) {
		return text;
	}
	return text.split(secret).join('[redacted]');
}

/**
 * The host of a base URL, plus the port when it is not the scheme's default: where requests actually go.
 * Leaves out the scheme, any credentials, the path, and the query. Undefined when the URL cannot be read.
 */
export function hostOf(baseUrl: string): string | undefined {
	try {
		return new URL(baseUrl.trim()).host || undefined;
	} catch {
		return undefined;
	}
}
