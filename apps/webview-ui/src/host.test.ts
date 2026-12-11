import { afterEach, describe, expect, it, vi } from 'vitest';
import { acquireHost } from './host';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('acquireHost (the editor webview)', () => {
	it('reports that the editor host offers the active file, @ mentions, / skills and setup buttons', () => {
		vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: vi.fn(), getState: vi.fn(), setState: vi.fn() }));
		expect(acquireHost().features).toEqual({ attachments: true, mentions: true, skills: true, editorSetup: true, settings: true });
	});

	it('passes messages and saved state through to the editor', () => {
		const api = { postMessage: vi.fn(), getState: vi.fn(() => ({ draft: 'x' })), setState: vi.fn() };
		vi.stubGlobal('acquireVsCodeApi', () => api);
		const host = acquireHost();
		host.post({ type: 'skill_add', name: 'alpha' });
		host.setState({ draft: 'y' });
		expect(api.postMessage).toHaveBeenCalledWith({ type: 'skill_add', name: 'alpha' });
		expect(api.setState).toHaveBeenCalledWith({ draft: 'y' });
		expect(host.getState()).toEqual({ draft: 'x' });
	});
});
