function escapeRegExp(char: string): string {
	return /[.+^${}()|[\]\\]/.test(char) ? `\\${char}` : char;
}

/**
 * Turns a glob into a regular expression over `/`-separated paths.
 * Supported: `*` (within one segment), `**` (across segments; `**` followed by `/` also matches no folder),
 * and `?` (one character within a segment). Everything else, including `{a,b}` and `[abc]`, is literal.
 */
export function globToRegExp(glob: string): RegExp {
	let out = '';
	for (let i = 0; i < glob.length; i++) {
		const char = glob[i];
		if (char === '*') {
			if (glob[i + 1] === '*') {
				const followedBySlash = glob[i + 2] === '/';
				out += followedBySlash ? '(?:.*/)?' : '.*';
				i += followedBySlash ? 2 : 1;
			} else {
				out += '[^/]*';
			}
		} else if (char === '?') {
			out += '[^/]';
		} else {
			out += escapeRegExp(char);
		}
	}
	return new RegExp(`^${out}$`);
}

/**
 * Whether a workspace-relative path matches a glob. A glob with no `/` is matched against the file name
 * at any depth (so `*.ts` finds `src/a/b.ts`); a glob with a `/` is matched against the whole path.
 */
export function matchesGlob(glob: string, path: string): boolean {
	const target = glob.includes('/') ? path : (path.split('/').pop() ?? path);
	return globToRegExp(glob).test(target);
}
