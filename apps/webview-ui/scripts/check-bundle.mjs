// Fails the build if the bundle could load anything remote or would not follow the theme.
// Usage: check-bundle.mjs [folder] [--html]  (the folder defaults to the editor's bundle; --html also checks index.html)
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const html = args.includes('--html');
const folder = args.find((a) => !a.startsWith('--'));
const dir = folder ? pathToFileURL(resolve(folder) + '/') : new URL('../../extension/dist/webview/', import.meta.url);
const css = readFileSync(new URL('index.css', dir), 'utf8');
const js = readFileSync(new URL('index.js', dir), 'utf8');
const problems = [];

if (/@import|url\(\s*["']?https?:/i.test(css)) {
	problems.push('index.css loads a remote resource');
}
if (!css.includes('--vscode-')) {
	problems.push('index.css does not use --vscode-* theme variables');
}
if (/(?:import\(|from\s*)["']https?:\/\//.test(js)) {
	problems.push('index.js imports a remote module');
}
if (/<script[^>]+src=["']?https?:/i.test(js)) {
	problems.push('index.js injects a remote script tag');
}
if (html) {
	if (!existsSync(new URL('index.html', dir))) {
		problems.push('index.html is missing');
	} else {
		const page = readFileSync(new URL('index.html', dir), 'utf8');
		if (/<script(?![^>]*\bsrc=)[^>]*>\s*\S/i.test(page) || /<style[\s>]/i.test(page) || /\son[a-z]+\s*=/i.test(page) || /style\s*=/i.test(page)) {
			problems.push('index.html has an inline script, style or handler (the policy forbids them)');
		}
		if (/(?:src|href)=["']?(?:https?:)?\/\//i.test(page)) {
			problems.push('index.html loads something from another origin');
		}
		if (!/src="\/index\.js"/.test(page) || !/href="\/index\.css"/.test(page)) {
			problems.push('index.html does not load /index.js and /index.css');
		}
	}
	if (!/prefers-color-scheme:\s*dark/.test(css)) {
		problems.push('index.css has no dark color set');
	}
}

if (problems.length > 0) {
	console.error(`Bundle check failed (${fileURLToPath(dir)}):\n- ${problems.join('\n- ')}`);
	process.exit(1);
}
console.log(`Bundle check passed (${fileURLToPath(dir)}): no remote loads, theme variables in use.`);
