import type { FetchFn } from '@mittr/core';

/** Only used by the Mittr integration, never by configurable provider transports. */
export function mittrFetch(origin: string, client: string, transport: FetchFn): FetchFn {
	return async (input, init) => {
		const url = new URL(input);
		if (url.origin !== origin || !['/v1/', '/desktop/', '/auth/desktop/'].some(prefix => url.pathname.startsWith(prefix))) {
			throw new Error('Unexpected Mittr API destination.');
		}
		const headers = new Headers(init?.headers);
		headers.set('X-Mittr-Client', client);
		return transport(input, { ...init, headers: Object.fromEntries(headers.entries()), redirect: 'error' });
	};
}
