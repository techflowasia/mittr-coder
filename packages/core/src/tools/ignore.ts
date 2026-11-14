interface Rule {
	/** Folder holding the ignore file, workspace-relative, `''` for the root. */
	base: string;
	negate: boolean;
	dirOnly: boolean;
	pattern: RegExp;
}

function escapeChar(char: string): string {
	return /[.+^${}()|[\]\\]/.test(char) ? `\\${char}` : char;
}

/** Compiles one gitignore pattern body (no leading `!`, no trailing `/`) to a regex over a path relative to its ignore file. */
function compile(body: string, anchored: boolean): RegExp {
	let out = '';
	for (let i = 0; i < body.length; i++) {
		const char = body[i];
		if (char === '*') {
			if (body[i + 1] === '*') {
				const atStart = i === 0 || body[i - 1] === '/';
				const slashAfter = body[i + 2] === '/';
				const atEnd = i + 2 >= body.length;
				if (atStart && slashAfter) {
					out += '(?:.*/)?';
					i += 2;
				} else if (atStart && atEnd) {
					out += '.*';
					i += 1;
				} else {
					out += '[^/]*';
					i += 1;
				}
			} else {
				out += '[^/]*';
			}
		} else if (char === '?') {
			out += '[^/]';
		} else if (char === '[') {
			const close = body.indexOf(']', i + 2);
			if (close === -1) {
				out += '\\[';
			} else {
				let set = body.slice(i + 1, close);
				if (set.startsWith('!')) {
					set = `^${set.slice(1)}`;
				}
				out += `[${set.replace(/\\/g, '\\\\')}]`;
				i = close;
			}
		} else if (char === '\\' && i + 1 < body.length) {
			out += escapeChar(body[i + 1]);
			i += 1;
		} else {
			out += escapeChar(char);
		}
	}
	return new RegExp(anchored ? `^${out}$` : `(?:^|/)${out}$`);
}

/**
 * A small `.gitignore` matcher for paths relative to the workspace root. Supports comments, negation,
 * folder-only patterns, anchoring, `*`, `?`, `**`, simple `[...]` sets, and nested ignore files (a deeper
 * file overrides a shallower one). A folder that is ignored hides everything inside it, as in git.
 * `.git` is always ignored. Not supported: global excludes and `.git/info/exclude`.
 */
export class IgnoreRules {
	private rules: Rule[] = [];

	/** Adds the rules from the `.gitignore` text found in `dir` (workspace-relative, `''` for the root). */
	addFile(dir: string, text: string): void {
		const base = dir.replace(/^\/+|\/+$/g, '');
		for (const rawLine of text.split(/\r?\n/)) {
			let line = rawLine.replace(/(?<!\\)\s+$/, '');
			if (line === '' || (line.startsWith('#') && !line.startsWith('\\#'))) {
				continue;
			}
			let negate = false;
			if (line.startsWith('!')) {
				negate = true;
				line = line.slice(1);
			} else if (line.startsWith('\\!') || line.startsWith('\\#')) {
				line = line.slice(1);
			}
			let dirOnly = false;
			if (line.endsWith('/')) {
				dirOnly = true;
				line = line.replace(/\/+$/, '');
			}
			if (line === '') {
				continue;
			}
			const anchored = line.startsWith('/') || line.includes('/');
			if (line.startsWith('/')) {
				line = line.slice(1);
			}
			this.rules.push({ base, negate, dirOnly, pattern: compile(line, anchored) });
		}
		// Shallower files first so a deeper file's rules are evaluated later and win.
		this.rules.sort((a, b) => depth(a.base) - depth(b.base));
	}

	/** Whether the path is ignored: by a rule on itself or because a folder above it is ignored. */
	isIgnored(path: string, isDirectory: boolean): boolean {
		const segments = path.split('/').filter((s) => s !== '');
		if (segments.includes('.git')) {
			return true;
		}
		for (let end = 1; end <= segments.length; end++) {
			const candidate = segments.slice(0, end).join('/');
			const candidateIsDir = end < segments.length ? true : isDirectory;
			if (this.matches(candidate, candidateIsDir)) {
				return true;
			}
		}
		return false;
	}

	private matches(path: string, isDirectory: boolean): boolean {
		let ignored = false;
		for (const rule of this.rules) {
			if (rule.dirOnly && !isDirectory) {
				continue;
			}
			let relative: string;
			if (rule.base === '') {
				relative = path;
			} else if (path.startsWith(`${rule.base}/`)) {
				relative = path.slice(rule.base.length + 1);
			} else {
				continue;
			}
			if (rule.pattern.test(relative)) {
				ignored = !rule.negate;
			}
		}
		return ignored;
	}
}

function depth(base: string): number {
	return base === '' ? 0 : base.split('/').length;
}
