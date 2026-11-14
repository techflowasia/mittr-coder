export type PathCheck = { ok: true; path: string } | { ok: false; reason: string };

export interface PathOptions {
	/** The empty path means the workspace root (for listing). Otherwise an empty path is refused. */
	allowRoot?: boolean;
}

/**
 * Checks a path the model gave and returns it normalized: relative to the workspace root, `/` separators,
 * no `.` or `..` segments, no trailing slash. This is the lexical half of the workspace boundary; the host
 * adapter additionally follows links on the real file system.
 */
export function checkWorkspacePath(input: unknown, options: PathOptions = {}): PathCheck {
	if (typeof input !== 'string') {
		return { ok: false, reason: 'The path must be text.' };
	}
	const raw = input.trim();
	if (raw.includes('\0')) {
		return { ok: false, reason: 'The path contains an invalid character.' };
	}
	if (/^([\\/]|[A-Za-z]:|~)/.test(raw)) {
		return { ok: false, reason: 'Paths must be relative to the workspace, not absolute.' };
	}
	const kept: string[] = [];
	for (const segment of raw.split(/[\\/]+/)) {
		if (segment === '' || segment === '.') {
			continue;
		}
		if (segment === '..') {
			if (kept.length === 0) {
				return { ok: false, reason: 'The path is outside the workspace.' };
			}
			kept.pop();
			continue;
		}
		kept.push(segment);
	}
	if (kept.length === 0) {
		return options.allowRoot ? { ok: true, path: '' } : { ok: false, reason: 'A file path is required.' };
	}
	return { ok: true, path: kept.join('/') };
}
