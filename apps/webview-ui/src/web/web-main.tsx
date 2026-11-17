import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '../App';
import './web-theme.css';
import '../styles.css';
import './web.css';
import { ConnectionGate } from './ConnectionGate';
import { createWebHost } from './web-host';

function tabStorage(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
	try {
		return window.sessionStorage;
	} catch {
		return undefined;
	}
}

const root = document.getElementById('root');
if (root) {
	const host = createWebHost({
		location: window.location,
		history: window.history,
		fetch: (input, init) => window.fetch(input, init),
		...(tabStorage() ? { storage: tabStorage() as Pick<Storage, 'getItem' | 'setItem'> } : {}),
		deliver: (message) => void window.dispatchEvent(new MessageEvent('message', { data: message })),
		setTimeout: (handler, ms) => window.setTimeout(handler, ms),
		clearTimeout: (handle) => window.clearTimeout(handle as number),
	});
	createRoot(root).render(
		<StrictMode>
			<ConnectionGate host={host}>
				<App host={host} />
			</ConnectionGate>
		</StrictMode>
	);
	host.start();
}
