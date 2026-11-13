import type { WebviewToHost } from '@mittr/protocol';

/** The small slice of the VS Code webview API the UI uses. Injected so tests need no VS Code. */
export interface HostApi {
	post(message: WebviewToHost): void;
	getState(): unknown;
	setState(state: unknown): void;
}

interface VsCodeApi {
	postMessage(message: unknown): void;
	getState(): unknown;
	setState(state: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

export function acquireHost(): HostApi {
	const api = acquireVsCodeApi();
	return {
		post: (message) => api.postMessage(message),
		getState: () => api.getState(),
		setState: (state) => api.setState(state),
	};
}
