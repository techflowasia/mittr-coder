import type { PanelState } from '@mittr/protocol';
import type { HostApi } from './host';

export function panelState(overrides: Partial<PanelState> = {}): PanelState {
	return {
		transcript: [],
		running: false,
		provider: 'anthropic',
		model: 'm1',
		recentModels: ['m1'],
		providers: [
			{ provider: 'anthropic', keyPresent: true },
			{ provider: 'openai-compatible', keyPresent: false },
		],
		chips: [],
		mentions: [],
		mode: 'code',
		...overrides,
	};
}

export function fakeHost(initialState?: unknown, features: Partial<HostApi['features']> = {}): HostApi & { posted: unknown[]; saved: unknown } {
	const host = {
		features: { attachments: true, mentions: true, skills: true, editorSetup: true, settings: true, ...features },
		posted: [] as unknown[],
		saved: initialState,
		post(message: unknown) {
			host.posted.push(message);
		},
		getState: () => host.saved,
		setState(state: unknown) {
			host.saved = state;
		},
	};
	return host;
}

/** Delivers a message from the host the way VS Code does. */
export function fromHost(message: unknown): void {
	window.dispatchEvent(new MessageEvent('message', { data: message }));
}
