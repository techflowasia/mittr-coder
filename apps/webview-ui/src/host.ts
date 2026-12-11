import type { WebviewToHost } from '@mittr/protocol';

/** The small slice of the VS Code webview API the UI uses. Injected so tests need no VS Code. */
export interface HostFeatures {
	/** The host has an editor: the active file and selection can be attached. */
	attachments: boolean;
	/** The host can complete `@` file mentions. */
	mentions: boolean;
	/** The host can offer skills with a leading `/`. */
	skills: boolean;
	/** The setup buttons act in the editor (set a key, open settings); without it the banner says what to do in words. */
	editorSetup: boolean;
	/** The host can store settings and ask the user to confirm, so the Settings page is offered. */
	settings: boolean;
}

export interface HostApi {
	/** What this host supports; the app hides what it cannot do. */
	features: HostFeatures;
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
		features: { attachments: true, mentions: true, skills: true, editorSetup: true, settings: true },
		post: (message) => api.postMessage(message),
		getState: () => api.getState(),
		setState: (state) => api.setState(state),
	};
}
