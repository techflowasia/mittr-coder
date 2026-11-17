import { useEffect, useState, type ReactNode } from 'react';
import type { Connection, WebHost } from './web-host';

/**
 * Shows what the connection needs the user to know, around an app that knows nothing about it: a notice and a
 * disabled page while reconnecting (so nothing can be sent, and a typed draft stays where it is), and a page of
 * its own when the token is refused or the server is locked.
 */
export function ConnectionGate({ host, children }: { host: WebHost; children: ReactNode }) {
	const [state, setState] = useState<Connection>(host.connection());
	useEffect(() => host.onConnection(setState), [host]);

	if (state === 'refused') {
		return (
			<main className="web-refused" role="alert">
				<h1>This page cannot use the server</h1>
				<p>The address has no token, or the token is not the one this server made. Open the address that mittr serve printed in your terminal again (it ends with #token=...).</p>
			</main>
		);
	}
	if (state === 'locked') {
		return (
			<main className="web-refused" role="alert">
				<h1>The server is not accepting this page</h1>
				<p>Too many wrong tokens were tried in the last minute, or five pages are already open. Close other pages, wait a minute, and open the address that mittr serve printed again.</p>
			</main>
		);
	}
	const connected = state === 'connected';
	return (
		<>
			{state === 'reconnecting' && (
				<div className="web-notice" role="status">
					Connection lost. Reconnecting…
				</div>
			)}
			<fieldset className="web-gate" disabled={!connected}>
				{children}
			</fieldset>
		</>
	);
}
