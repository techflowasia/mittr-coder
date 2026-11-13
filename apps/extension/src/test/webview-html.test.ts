import * as assert from 'assert';
import { buildWebviewHtml } from '../webview-html';

const html = buildWebviewHtml({
	cspSource: 'https://file+.vscode-resource.vscode-cdn.net',
	scriptUri: 'https://file+.vscode-resource.vscode-cdn.net/x/index.js',
	styleUri: 'https://file+.vscode-resource.vscode-cdn.net/x/index.css',
});

suite('Webview HTML', () => {
	test('has a strict content security policy', () => {
		const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? '';
		assert.ok(csp.startsWith("default-src 'none'"));
		assert.ok(csp.includes('script-src https://file+.vscode-resource.vscode-cdn.net'));
		assert.ok(!csp.includes('unsafe'), 'no unsafe-inline or unsafe-eval');
		assert.ok(!/script-src[^;]*\bhttps?:\/\/(?!file\+)/.test(csp), 'no remote script origin');
	});

	test('has no inline scripts and loads only the bundled assets', () => {
		const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
		assert.strictEqual(scripts.length, 1);
		assert.ok(scripts[0][1].includes('src="https://file+.vscode-resource.vscode-cdn.net/x/index.js"'));
		assert.strictEqual(scripts[0][2].trim(), '');
		const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
		assert.deepStrictEqual(urls.sort(), [
			'https://file+.vscode-resource.vscode-cdn.net/x/index.css',
			'https://file+.vscode-resource.vscode-cdn.net/x/index.js',
		]);
		assert.ok(!/\son\w+="/.test(html), 'no inline event handlers');
	});
});
