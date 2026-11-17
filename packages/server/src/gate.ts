/**
 * What makes a request one the server will look at. A web page on another site can send a request to 127.0.0.1,
 * and a page whose name was re-pointed at 127.0.0.1 (DNS rebinding) is then "same origin" to the server, so the
 * server checks the Host and Origin a browser sends, and the fetch metadata when there is any.
 */
export interface RequestHeaders {
	host?: string;
	origin?: string;
	secFetchSite?: string;
}

export type GateResult = { ok: true } | { ok: false; reason: string };

export function checkRequest(headers: RequestHeaders, port: number): GateResult {
	const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
	if (headers.host === undefined || !hosts.includes(headers.host.toLowerCase())) {
		return { ok: false, reason: 'host' };
	}
	if (headers.origin !== undefined && !hosts.map((h) => `http://${h}`).includes(headers.origin.toLowerCase())) {
		return { ok: false, reason: 'origin' };
	}
	if (headers.secFetchSite !== undefined && headers.secFetchSite !== 'same-origin' && headers.secFetchSite !== 'none') {
		return { ok: false, reason: 'fetch-site' };
	}
	return { ok: true };
}
