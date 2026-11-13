// Fails the build if the bundle could load anything remote or would not follow the editor theme.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = new URL('../../extension/dist/webview/', import.meta.url);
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

if (problems.length > 0) {
	console.error(`Bundle check failed (${fileURLToPath(dir)}):\n- ${problems.join('\n- ')}`);
	process.exit(1);
}
console.log('Bundle check passed: no remote loads, theme variables in use.');
