import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

const extension = () => vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder')!;
const pngSize = (file: string): [number, number] => {
	const bytes = fs.readFileSync(file);
	assert.strictEqual(bytes.subarray(1, 4).toString('latin1'), 'PNG', 'a PNG file');
	return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};

suite('Sidebar view in the manifest', () => {
	test('the chat has an Activity Bar container on the shared editor API baseline and one webview view', () => {
		const contributes = extension().packageJSON.contributes;
		assert.deepStrictEqual(contributes.viewsContainers.activitybar, [{ id: 'mittr', title: 'Mittr Code', icon: 'media/mittr.svg' }]);
		assert.strictEqual(contributes.viewsContainers.secondarySidebar, undefined);
		assert.strictEqual(extension().packageJSON.engines.vscode, '^1.107.0');
		assert.ok(extension().packageJSON.activationEvents.includes('onStartupFinished'));
		assert.deepStrictEqual(contributes.views.mittr, [{ type: 'webview', id: 'mittrCoder.chat', name: 'Chat' }]);
	});

	test('Open Chat keeps its id and title, and nothing puts a tab button in the editor title any more', () => {
		const contributes = extension().packageJSON.contributes;
		const open = contributes.commands.find((c: { command: string }) => c.command === 'mittr-coder.openChat');
		assert.deepStrictEqual(open, { command: 'mittr-coder.openChat', title: 'Mittr Code: Open Chat' });
		assert.strictEqual(contributes.menus?.['editor/title'], undefined);
	});

	test('the Activity Bar icon is one SVG that takes the theme color and holds no script', () => {
		const svg = fs.readFileSync(path.join(extension().extensionPath, 'media', 'mittr.svg'), 'utf8');
		assert.match(svg, /^<svg [^>]*viewBox="0 0 24 24"/);
		assert.match(svg, /(?:fill|stroke)="currentColor"/);
		assert.ok(!svg.includes('M4 3.5h16'), 'not the previous speech-bubble drawing');
		assert.ok(!/<script|onload|onclick|href=|<image|<style/i.test(svg), 'no script, handler, link, image or style');
		const colors = [...svg.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);
		assert.ok(colors.length > 0 && colors.every((c) => c === 'currentColor' || c === 'none'), `only currentColor or none, got ${colors}`);
		assert.ok(!/#[0-9a-f]{3,8}\b|rgb\(/i.test(svg), 'no hard-coded color');
	});

	test('the Extensions-list icon is a 128 by 128 PNG named in the manifest', () => {
		const icon = extension().packageJSON.icon as string;
		assert.strictEqual(icon, 'media/icon.png');
		assert.deepStrictEqual(pngSize(path.join(extension().extensionPath, icon)), [128, 128]);
	});

	test('the icon sources are kept out of the .vsix, and the icon in use is not the previous one', () => {
		const root = extension().extensionPath;
		const ignore = fs.readFileSync(path.join(root, '.vscodeignore'), 'utf8').split('\n').map((l) => l.trim());
		for (const file of ['media/icon-previous.png', 'media/icon-source.jpg']) {
			assert.ok(ignore.includes(file), `${file} must be ignored when packaging`);
		}
		assert.ok(!fs.readFileSync(path.join(root, 'media', 'icon.png')).equals(fs.readFileSync(path.join(root, 'media', 'icon-previous.png'))), 'icon.png is the new logo');
	});

	test('the package carries a license and the listing metadata a marketplace shows', () => {
		const manifest = extension().packageJSON;
		const root = extension().extensionPath;
		assert.strictEqual(manifest.license, 'MIT');
		const text = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8');
		assert.match(text, /^MIT License\n/);
		assert.ok(text.includes('Copyright (c)'), 'names a copyright holder');
		assert.strictEqual(text, fs.readFileSync(path.join(root, '..', '..', 'LICENSE'), 'utf8'), 'the packaged license text matches the repository one');
		assert.match(manifest.bugs.url, /^https:\/\/github\.com\/.+\/issues$/);
		assert.match(manifest.homepage, /^https:\/\//);
		assert.ok(Array.isArray(manifest.keywords) && manifest.keywords.length > 0, 'has keywords');
		const ignore = fs.readFileSync(path.join(root, '.vscodeignore'), 'utf8').split('\n').map((l) => l.trim());
		assert.ok(!ignore.some((pattern) => /^(LICENSE|\*\*\/LICENSE|\*\.?\*?)$/.test(pattern)), 'LICENSE must not be ignored');
	});

	test('the packaging ignore list does not leave the icons out of the .vsix', () => {
		const ignore = fs.readFileSync(path.join(extension().extensionPath, '.vscodeignore'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
		for (const file of ['media/mittr.svg', 'media/icon.png']) {
			assert.ok(!ignore.some((pattern) => pattern === 'media/**' || pattern === 'media' || pattern === `${file}` || pattern === '**/*.png' || pattern === '**/*.svg'), `${file} must not be ignored`);
		}
	});
});
