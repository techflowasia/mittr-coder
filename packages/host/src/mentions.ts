import { FileSystemError, checkWorkspacePath, isSecretFileName, type FileSystemPort } from '@mittr/core';
import { CONTEXT_LIMIT, truncateToLimit, type Attachment } from './context';

/** Most files that can be mentioned in one message. */
export const MAX_MENTIONS = 5;
/** Most matches the picker shows. */
export const MAX_MATCHES = 8;
/** Most bytes read from a mentioned file; the rest of the budget logic cuts further. */
const READ_BYTES = 200_000;

const BINARY_EXTENSIONS = new Set([
	'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'tiff', 'pdf', 'zip', 'gz', 'tgz', 'tar', 'bz2', 'xz', '7z', 'rar', 'jar', 'war', 'class',
	'exe', 'dll', 'so', 'dylib', 'o', 'a', 'bin', 'wasm', 'woff', 'woff2', 'ttf', 'otf', 'eot', 'mp3', 'mp4', 'mov', 'avi', 'mkv', 'wav', 'flac',
	'psd', 'sqlite', 'db', 'pyc', 'lock',
]);

/** Whether a path looks binary from its extension alone. The real check is made on the content when the file is read. */
export function hasBinaryExtension(path: string): boolean {
	const name = path.split('/').pop() ?? path;
	const dot = name.lastIndexOf('.');
	return dot > 0 && BINARY_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
}

const IGNORED_SEGMENTS = new Set(['node_modules', '.git']);

function offered(path: string): boolean {
	return !isSecretFileName(path) && !hasBinaryExtension(path) && !path.split('/').some((s) => IGNORED_SEGMENTS.has(s));
}

function inOrder(query: string, text: string): boolean {
	let at = 0;
	for (const char of text) {
		if (char === query[at]) {
			at++;
			if (at === query.length) {
				return true;
			}
		}
	}
	return query.length === 0;
}

/**
 * The files the picker offers for what was typed after `@`: secret-looking names, binary-looking extensions, and
 * anything inside `node_modules` or `.git` are never offered. A file matches when the query's characters appear in
 * order in its path (case does not matter). The best are a name that starts with the query, then a name that
 * contains it, then a path that contains it, then a loose match; shorter paths first.
 */
export function rankPaths(paths: readonly string[], query: string, limit = MAX_MATCHES): string[] {
	const q = query.trim().toLowerCase();
	const scored: Array<{ path: string; score: number }> = [];
	for (const path of paths) {
		if (!offered(path)) {
			continue;
		}
		const lower = path.toLowerCase();
		const name = lower.split('/').pop() ?? lower;
		let score: number;
		if (q === '') {
			score = 0;
		} else if (name.startsWith(q)) {
			score = 0;
		} else if (name.includes(q)) {
			score = 1;
		} else if (lower.includes(q)) {
			score = 2;
		} else if (inOrder(q, lower)) {
			score = 3;
		} else {
			continue;
		}
		scored.push({ path, score });
	}
	scored.sort((a, b) => a.score - b.score || a.path.length - b.path.length || a.path.localeCompare(b.path));
	return scored.slice(0, limit).map((s) => s.path);
}

export type MentionCheck = { ok: true; path: string } | { ok: false; notice: string };

/**
 * The checks that need only the text of the path, made when a mention is added: inside the workspace, not a
 * secret-looking name, not a binary extension. The content checks (a real file, not binary, inside the real
 * workspace) are made when the file is read.
 */
export function checkMention(raw: unknown): MentionCheck {
	const checked = checkWorkspacePath(raw);
	if (!checked.ok) {
		return { ok: false, notice: `${typeof raw === 'string' ? raw : 'That path'} was not attached: ${checked.reason.replace(/\.$/, '').toLowerCase()}.` };
	}
	if (isSecretFileName(checked.path)) {
		return { ok: false, notice: `${checked.path} was not attached: it is excluded because it may contain secrets.` };
	}
	if (hasBinaryExtension(checked.path)) {
		return { ok: false, notice: `${checked.path} was not attached: it looks like a binary file.` };
	}
	return { ok: true, path: checked.path };
}

export interface MentionResult {
	attachments: Attachment[];
	/** One line for each file that was left out, saying why. */
	notices: string[];
}

function describeFailure(error: unknown, path: string): string {
	if (error instanceof FileSystemError) {
		switch (error.code) {
			case 'not_found':
				return `${path} was not attached: it no longer exists.`;
			case 'is_a_directory':
				return `${path} was not attached: it is a folder.`;
			case 'outside_workspace':
				return `${path} was not attached: it is outside the workspace.`;
			case 'no_workspace':
				return `${path} was not attached: no workspace is open.`;
			default:
				return `${path} was not attached: ${error.message}`;
		}
	}
	return `${path} was not attached: it could not be read.`;
}

/**
 * Reads the mentioned files through the same file system the tools use (so links that leave the workspace, binary
 * content, and unsaved editor text are handled as they are for the tools), and cuts them to what is left of the
 * message's budget after what is already attached. A file that cannot be attached is left out with a notice. A file
 * already attached as the active file is not attached twice. Every path is checked again here, whatever sent it.
 */
export async function attachMentions(
	paths: readonly string[],
	fs: FileSystemPort,
	already: readonly Attachment[],
	limit = CONTEXT_LIMIT
): Promise<MentionResult> {
	let budget = limit - already.reduce((sum, a) => sum + a.content.length, 0);
	const alreadyFiles = new Set(already.filter((a) => a.kind === 'file').map((a) => a.path));
	const attachments: Attachment[] = [];
	const notices: string[] = [];
	const seen = new Set<string>();
	for (const raw of paths.slice(0, MAX_MENTIONS)) {
		const checked = checkMention(raw);
		if (!checked.ok) {
			notices.push(checked.notice);
			continue;
		}
		if (seen.has(checked.path) || alreadyFiles.has(checked.path)) {
			continue;
		}
		seen.add(checked.path);
		let content;
		try {
			content = await fs.read(checked.path, { maxBytes: READ_BYTES });
		} catch (error) {
			notices.push(describeFailure(error, checked.path));
			continue;
		}
		if (content.binary) {
			notices.push(`${checked.path} was not attached: it looks like a binary file.`);
			continue;
		}
		const room = Math.max(budget, 0);
		const cut = truncateToLimit(content.text, room);
		budget -= cut.text.length;
		attachments.push({ kind: 'file', path: checked.path, truncated: cut.truncated || content.truncated, content: cut.text });
	}
	return { attachments, notices };
}
