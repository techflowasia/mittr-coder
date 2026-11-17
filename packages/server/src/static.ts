import * as fs from 'fs';
import * as path from 'path';

/** The only files that are ever served, by the exact path asked for. Nothing else is looked up, and no path is built from the request. */
const FILES: Readonly<Record<string, { file: string; type: string }>> = {
	'/': { file: 'index.html', type: 'text/html; charset=utf-8' },
	'/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
	'/index.js': { file: 'index.js', type: 'text/javascript; charset=utf-8' },
	'/index.css': { file: 'index.css', type: 'text/css; charset=utf-8' },
};

/** What the server shows when no web UI was given: plain text and no script, so it needs no exception in the policy. */
export const BUILT_IN_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Mittr Coder server</title></head>
<body><p>The Mittr Coder server is running on this machine.</p><p>The web UI is not installed.</p></body></html>
`;

export interface StaticAnswer {
	body: string | Buffer;
	type: string;
	/** Pages carry the content security policy. */
	page: boolean;
}

/** The file for a path, or undefined for a 404. */
export function staticFor(pathname: string, staticDir: string | undefined): StaticAnswer | undefined {
	const entry = Object.prototype.hasOwnProperty.call(FILES, pathname) ? FILES[pathname] : undefined;
	if (!entry) {
		return undefined;
	}
	const page = entry.file === 'index.html';
	if (!staticDir) {
		return page ? { body: BUILT_IN_PAGE, type: entry.type, page: true } : undefined;
	}
	try {
		return { body: fs.readFileSync(path.join(staticDir, entry.file)), type: entry.type, page };
	} catch {
		return undefined;
	}
}
