import { FileSystemError } from '../errors';
import type { FileSystemPort } from '../ports';
import { asObject, positiveIntField, stringField, type Parsed } from './input';
import { checkWorkspacePath } from './path';
import { isSecretFileName } from './secret';
import type { Tool, ToolOutput } from './tool';

/** Most characters of file text one `read_file` call returns. */
export const READ_FILE_MAX_CHARS = 100_000;
/** Most bytes the host is asked to read for one call. */
export const READ_FILE_MAX_BYTES = 2_000_000;
/** Most entries one `list_files` call returns. */
export const LIST_MAX_ENTRIES = 500;
/** Most hits one `search_files` call returns, and the longest line shown for a hit. */
export const SEARCH_MAX_HITS = 50;
export const SEARCH_MAX_LINE_CHARS = 200;

export function describeFsError(error: unknown, path: string): string {
	if (error instanceof FileSystemError) {
		switch (error.code) {
			case 'not_found':
				return `Not found: ${path}`;
			case 'is_a_directory':
				return `${path} is a folder. Use list_files to see what is inside.`;
			case 'not_a_directory':
				return `${path} is a file, not a folder. Use read_file to read it.`;
			case 'outside_workspace':
				return `${path} is outside the workspace.`;
			case 'no_workspace':
				return 'No workspace is open.';
			default:
				return error.message;
		}
	}
	return error instanceof Error ? error.message : String(error);
}

function fail(text: string): ToolOutput {
	return { ok: false, text };
}

function range(startLine?: number, endLine?: number): string {
	if (startLine === undefined && endLine === undefined) {
		return '';
	}
	return ` (lines ${startLine ?? 1}-${endLine ?? 'end'})`;
}

/* ------------------------------------------------------------------------------------------------ */

interface ReadFileInput {
	path: string;
	startLine?: number;
	endLine?: number;
}

function parseReadFile(input: unknown): Parsed<ReadFileInput> {
	const obj = asObject(input);
	if (!obj.ok) {
		return obj;
	}
	const rawPath = stringField(obj.value, 'path', true);
	if (!rawPath.ok) {
		return rawPath;
	}
	const checked = checkWorkspacePath(rawPath.value);
	if (!checked.ok) {
		return { ok: false, reason: checked.reason };
	}
	const start = positiveIntField(obj.value, 'startLine');
	if (!start.ok) {
		return start;
	}
	const end = positiveIntField(obj.value, 'endLine');
	if (!end.ok) {
		return end;
	}
	if (start.value !== undefined && end.value !== undefined && end.value < start.value) {
		return { ok: false, reason: '"endLine" must not be before "startLine".' };
	}
	return { ok: true, value: { path: checked.path, startLine: start.value, endLine: end.value } };
}

export function createReadFileTool(fs: FileSystemPort): Tool {
	return {
		name: 'read_file',
		description:
			'Read a text file in the workspace. Give a path relative to the workspace root. Optionally give startLine and endLine (1-based, inclusive) to read part of a large file. Binary files and files that may contain secrets cannot be read.',
		inputSchema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'File path relative to the workspace root, for example src/app.ts.' },
				startLine: { type: 'integer', minimum: 1, description: 'First line to return (1-based).' },
				endLine: { type: 'integer', minimum: 1, description: 'Last line to return (inclusive).' },
			},
			required: ['path'],
		},
		risk: 'read',
		prepare(input) {
			const parsed = parseReadFile(input);
			if (!parsed.ok) {
				return { ok: false, reason: parsed.reason };
			}
			const { path, startLine, endLine } = parsed.value;
			return {
				ok: true,
				invocation: {
					summary: `Read ${path}${range(startLine, endLine)}`,
					// A secret-looking name is read only when the user approves this very call.
					...(isSecretFileName(path)
						? {
								approval: {
									kind: 'secret_read' as const,
									summary: `Read ${path}`,
									path,
									refusal: secretRefusal(path),
								},
							}
						: {}),
					run: async (context) => readFile(fs, parsed.value, context.approved === true),
				},
			};
		},
	};
}

function secretRefusal(path: string): string {
	return `${path} is excluded because it may contain secrets, so it cannot be read.`;
}

async function readFile(fs: FileSystemPort, { path, startLine, endLine }: ReadFileInput, approved: boolean): Promise<ToolOutput> {
	// Without the user's approval the host is not asked for anything, so neither saved nor unsaved text is ever read.
	// The loop only runs a secret-looking read after approval; this check also holds for a caller that skips the loop.
	if (isSecretFileName(path) && !approved) {
		return { ok: false, code: 'refused', text: secretRefusal(path) };
	}
	let content;
	try {
		content = await fs.read(path, { maxBytes: READ_FILE_MAX_BYTES });
	} catch (error) {
		return fail(describeFsError(error, path));
	}
	if (content.binary) {
		return fail(`${path} looks like a binary file and cannot be shown as text.`);
	}
	const lines = content.text.split(/\r?\n/);
	if (lines.length > 0 && lines[lines.length - 1] === '') {
		lines.pop();
	}
	const total = lines.length;
	if (total === 0) {
		return { ok: true, text: `${path} is empty.` };
	}
	const first = startLine ?? 1;
	if (first > total) {
		return fail(`${path} has only ${total} lines, so line ${first} does not exist.`);
	}
	const last = Math.min(endLine ?? total, total);

	// Keep whole lines while they fit in the per-call limit; a single huge line is cut inside the line.
	const kept: string[] = [];
	let size = 0;
	let cutInsideLine = false;
	for (let i = first - 1; i < last; i++) {
		const cost = lines[i].length + 1;
		if (size + cost > READ_FILE_MAX_CHARS) {
			if (kept.length === 0) {
				kept.push(lines[i].slice(0, READ_FILE_MAX_CHARS));
				cutInsideLine = true;
			}
			break;
		}
		kept.push(lines[i]);
		size += cost;
	}
	const shownEnd = first + kept.length - 1;
	const partialFile = content.truncated ? ' The file is larger than 2 MB, so only its beginning is available.' : '';
	let text = `${path}: lines ${first}-${shownEnd} of ${total}${content.truncated ? '+' : ''}\n${kept.join('\n')}`;
	if (shownEnd < last || cutInsideLine) {
		text += `\n[Cut at ${READ_FILE_MAX_CHARS} characters. ${
			cutInsideLine ? 'This line is longer than the limit.' : `To continue, read from line ${shownEnd + 1} (startLine: ${shownEnd + 1}).`
		}]`;
	} else if (partialFile) {
		text += `\n[${partialFile.trim()}]`;
	}
	return { ok: true, text };
}

/* ------------------------------------------------------------------------------------------------ */

export function createListFilesTool(fs: FileSystemPort): Tool {
	return {
		name: 'list_files',
		description:
			'List the files and folders directly inside one workspace folder (the workspace root when no path is given). Folders end with a slash. Files ignored by version control are left out.',
		inputSchema: {
			type: 'object',
			properties: { path: { type: 'string', description: 'Folder path relative to the workspace root. Leave out for the root.' } },
		},
		risk: 'read',
		prepare(input) {
			const obj = asObject(input ?? {});
			if (!obj.ok) {
				return { ok: false, reason: obj.reason };
			}
			const rawPath = stringField(obj.value, 'path', false);
			if (!rawPath.ok) {
				return { ok: false, reason: rawPath.reason };
			}
			const checked = checkWorkspacePath(rawPath.value ?? '', { allowRoot: true });
			if (!checked.ok) {
				return { ok: false, reason: checked.reason };
			}
			const path = checked.path;
			const label = path === '' ? 'the workspace root' : path;
			return {
				ok: true,
				invocation: {
					summary: `List ${label}`,
					run: async () => {
						let entries;
						try {
							entries = await fs.list(path);
						} catch (error) {
							return fail(describeFsError(error, path === '' ? 'the workspace root' : path));
						}
						entries.sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
						if (entries.length === 0) {
							return { ok: true, text: `${label} is empty.` };
						}
						const shown = entries.slice(0, LIST_MAX_ENTRIES);
						let text = `Contents of ${label} (${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}):\n${shown
							.map((e) => (e.isDirectory ? `${e.name}/` : e.name))
							.join('\n')}`;
						if (entries.length > shown.length) {
							text += `\n[${entries.length - shown.length} more entries not shown.]`;
						}
						return { ok: true, text };
					},
				},
			};
		},
	};
}

/* ------------------------------------------------------------------------------------------------ */

export function createSearchFilesTool(fs: FileSystemPort): Tool {
	return {
		name: 'search_files',
		description:
			'Find lines that contain some text, across the workspace. The search is case-insensitive and literal (not a pattern). Optionally limit it with a file-name glob such as src/**/*.ts. Files ignored by version control, binary files, and files that may contain secrets are skipped.',
		inputSchema: {
			type: 'object',
			properties: {
				query: { type: 'string', description: 'Text to look for.' },
				glob: { type: 'string', description: 'Optional glob limiting which files are searched, for example **/*.ts.' },
			},
			required: ['query'],
		},
		risk: 'read',
		prepare(input) {
			const obj = asObject(input);
			if (!obj.ok) {
				return { ok: false, reason: obj.reason };
			}
			const query = stringField(obj.value, 'query', true);
			if (!query.ok) {
				return { ok: false, reason: query.reason };
			}
			if (!query.value || query.value.trim() === '') {
				return { ok: false, reason: '"query" must not be empty.' };
			}
			const glob = stringField(obj.value, 'glob', false);
			if (!glob.ok) {
				return { ok: false, reason: glob.reason };
			}
			if (glob.value !== undefined && (/^[\\/]/.test(glob.value) || glob.value.split(/[\\/]/).includes('..') || glob.value.includes('\0'))) {
				return { ok: false, reason: '"glob" must be a pattern relative to the workspace, without "..".' };
			}
			const text = query.value;
			const pattern = glob.value?.trim() ? glob.value.trim().replace(/\\/g, '/') : undefined;
			return {
				ok: true,
				invocation: {
					summary: `Search for "${text}"${pattern ? ` in ${pattern}` : ''}`,
					run: async ({ signal }) => {
						let result;
						try {
							result = await fs.search({ query: text, glob: pattern, limit: SEARCH_MAX_HITS, exclude: isSecretFileName, signal });
						} catch (error) {
							return fail(describeFsError(error, 'the workspace'));
						}
						// Belt and braces: never show a hit from a secret-looking file even if the host returned one.
						const hits = result.hits.filter((h) => !isSecretFileName(h.path));
						const incompleteNote = result.incomplete ? '\n[The search stopped early because the workspace has too many files, so it may have missed some.]' : '';
						if (hits.length === 0) {
							return { ok: true, text: `No matches found for "${text}".${incompleteNote}` };
						}
						const lines = hits.map((h) => {
							const line = h.text.length > SEARCH_MAX_LINE_CHARS ? `${h.text.slice(0, SEARCH_MAX_LINE_CHARS)}… [line cut]` : h.text;
							return `${h.path}:${h.line}: ${line}`;
						});
						let out = `${hits.length} ${hits.length === 1 ? 'match' : 'matches'} for "${text}":\n${lines.join('\n')}`;
						if (result.moreExist) {
							out += '\n[More matches exist. Narrow the search with a glob or more specific text.]';
						}
						return { ok: true, text: out + incompleteNote };
					},
				},
			};
		},
	};
}

/** The three read-only workspace tools over one file system. */
export function createReadTools(fs: FileSystemPort): Tool[] {
	return [createReadFileTool(fs), createListFilesTool(fs), createSearchFilesTool(fs)];
}
