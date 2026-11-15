import { FileSystemError } from '../errors';
import { makeDiff } from '../diff';
import type { FileSystemPort } from '../ports';
import { asObject, stringField, type Parsed } from './input';
import { checkWorkspacePath } from './path';
import { describeFsError } from './read-tools';
import { isSecretFileName } from './secret';
import type { ApprovalNeed, ReviewResult, Tool, ToolOutput } from './tool';

/** Largest file `edit_file` will change, in bytes. A larger file fails and nothing is read into a diff. */
export const EDIT_FILE_MAX_BYTES = 1_000_000;
/** Most characters of text one `write_file` call may create a file with. */
export const WRITE_FILE_MAX_CHARS = 100_000;

function fail(text: string): ToolOutput {
	return { ok: false, text };
}

function secretRefusal(path: string, action: string): string {
	return `${path} is excluded because it may contain secrets, so it cannot be ${action}.`;
}

function plural(n: number, word: string): string {
	return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function occurrences(text: string, search: string): number[] {
	const at: number[] = [];
	for (let i = text.indexOf(search); i !== -1; i = text.indexOf(search, i + search.length)) {
		at.push(i);
	}
	return at;
}

/** What a failed write means: the file moved after the user saw the change (the only way a checked write fails). */
function writeFailure(error: unknown, path: string, creating: boolean): ToolOutput {
	if (error instanceof FileSystemError && error.code === 'changed') {
		return fail(
			creating
				? `${path} now exists, so nothing was written. Use read_file to look at it, then edit_file to change it.`
				: `${path} changed after the change was shown, so nothing was written. Read the file again and make the edit again.`
		);
	}
	return fail(describeFsError(error, path));
}

/* ------------------------------------------------------------------------------------------------ */

interface EditInput {
	path: string;
	search: string;
	replace: string;
}

function parseEdit(input: unknown): Parsed<EditInput> {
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
	const search = stringField(obj.value, 'search', true);
	if (!search.ok) {
		return search;
	}
	const replace = stringField(obj.value, 'replace', true);
	if (!replace.ok) {
		return replace;
	}
	if (search.value === '') {
		return { ok: false, reason: '"search" must not be empty. To create a file use write_file.' };
	}
	if (search.value === replace.value) {
		return { ok: false, reason: 'nothing would change: "search" and "replace" are the same.' };
	}
	return { ok: true, value: { path: checked.path, search: search.value as string, replace: replace.value as string } };
}

export function createEditFileTool(fs: FileSystemPort): Tool {
	return {
		name: 'edit_file',
		description:
			'Change an existing text file by replacing one piece of text with another. Give the path relative to the workspace root, the exact text to find ("search", copied from the file including whitespace, matching exactly once), and the text to put in its place ("replace"). Read the file first. Use the smallest block that is unique, and one place per call. The user sees the change and must approve it. Files that may contain secrets cannot be changed.',
		inputSchema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'File path relative to the workspace root, for example src/app.ts.' },
				search: { type: 'string', description: 'The exact text to find. It must appear in the file exactly once.' },
				replace: { type: 'string', description: 'The text to put in its place. May be empty to remove the found text.' },
			},
			required: ['path', 'search', 'replace'],
		},
		risk: 'write',
		prepare(input) {
			const parsed = parseEdit(input);
			if (!parsed.ok) {
				return { ok: false, reason: parsed.reason };
			}
			const { path, search, replace } = parsed.value;
			const summary = `Edit ${path}`;
			if (isSecretFileName(path)) {
				const text = secretRefusal(path, 'changed');
				return { ok: true, invocation: { summary, run: async () => ({ ok: false, code: 'refused', text }) } };
			}
			// What the check saw: the text the user's diff was made from and the text that replaces it.
			let reviewed: { before: string; after: string; added: number; removed: number } | undefined;
			const need: ApprovalNeed = {
				kind: 'edit_file',
				summary,
				path,
				change: 'edit',
				refusal: `Nobody can approve this, so ${path} was not changed.`,
			};
			return {
				ok: true,
				invocation: {
					summary,
					approval: need,
					review: async (): Promise<ReviewResult> => {
						let content;
						try {
							content = await fs.read(path, { maxBytes: EDIT_FILE_MAX_BYTES });
						} catch (error) {
							if (error instanceof FileSystemError && error.code === 'not_found') {
								return { ok: false, output: fail(`Not found: ${path}. Use write_file to create a new file.`) };
							}
							return { ok: false, output: fail(describeFsError(error, path)) };
						}
						if (content.binary) {
							return { ok: false, output: fail(`${path} looks like a binary file and cannot be edited as text.`) };
						}
						if (content.truncated) {
							return { ok: false, output: fail(`${path} is too large to edit (over ${EDIT_FILE_MAX_BYTES} bytes).`) };
						}
						const before = content.text;
						const found = occurrences(before, search);
						if (found.length === 0) {
							const lineEndingHint =
								before.includes('\r\n') && !search.includes('\r\n') && search.includes('\n')
									? ' The file uses Windows line endings (\\r\\n), and the text to find has \\n only.'
									: '';
							return { ok: false, output: fail(`The text to find was not found in ${path}.${lineEndingHint} Read the file again and copy the text exactly.`) };
						}
						if (found.length > 1) {
							return { ok: false, output: fail(`The text to find appears ${found.length} times in ${path}. Include more surrounding text so it matches exactly once.`) };
						}
						const after = before.slice(0, found[0]) + replace + before.slice(found[0] + search.length);
						const diff = makeDiff(before, after);
						reviewed = { before, after, added: diff.added, removed: diff.removed };
						return { ok: true, approval: { ...need, diff } };
					},
					run: async (context) => {
						if (!context.approved) {
							return { ok: false, code: 'refused', text: need.refusal };
						}
						if (!reviewed) {
							return fail(`The change to ${path} was not checked first, so nothing was written.`);
						}
						try {
							await fs.write(path, reviewed.after, reviewed.before);
						} catch (error) {
							return writeFailure(error, path, false);
						}
						return { ok: true, text: `Edited ${path}: ${plural(reviewed.added, 'line')} added, ${reviewed.removed} removed.` };
					},
				},
			};
		},
	};
}

/* ------------------------------------------------------------------------------------------------ */

interface WriteInput {
	path: string;
	content: string;
}

function parseWrite(input: unknown): Parsed<WriteInput> {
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
	const content = stringField(obj.value, 'content', true);
	if (!content.ok) {
		return content;
	}
	if ((content.value as string).length > WRITE_FILE_MAX_CHARS) {
		return { ok: false, reason: `"content" is longer than ${WRITE_FILE_MAX_CHARS} characters. Create the file with less text, then add the rest with edit_file.` };
	}
	return { ok: true, value: { path: checked.path, content: content.value as string } };
}

export function createWriteFileTool(fs: FileSystemPort): Tool {
	return {
		name: 'write_file',
		description:
			'Create a new text file in the workspace. Give the path relative to the workspace root and the full text. It never replaces an existing file; use edit_file for that. Missing folders on the path are created. The user sees the new file and must approve it. Files that may contain secrets cannot be created.',
		inputSchema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'Path of the new file relative to the workspace root, for example src/util/math.ts.' },
				content: { type: 'string', description: 'The full text of the new file.' },
			},
			required: ['path', 'content'],
		},
		risk: 'write',
		prepare(input) {
			const parsed = parseWrite(input);
			if (!parsed.ok) {
				return { ok: false, reason: parsed.reason };
			}
			const { path, content } = parsed.value;
			const summary = `Create ${path}`;
			if (isSecretFileName(path)) {
				const text = secretRefusal(path, 'created');
				return { ok: true, invocation: { summary, run: async () => ({ ok: false, code: 'refused', text }) } };
			}
			let checked = false;
			const need: ApprovalNeed = {
				kind: 'create_file',
				summary,
				path,
				change: 'create',
				refusal: `Nobody can approve this, so ${path} was not created.`,
			};
			return {
				ok: true,
				invocation: {
					summary,
					approval: need,
					review: async (): Promise<ReviewResult> => {
						try {
							await fs.read(path, { maxBytes: 1 });
							return { ok: false, output: fail(`${path} already exists. Use edit_file to change an existing file.`) };
						} catch (error) {
							if (error instanceof FileSystemError && error.code === 'is_a_directory') {
								return { ok: false, output: fail(`${path} is a folder, so a file cannot be created there.`) };
							}
							if (!(error instanceof FileSystemError && error.code === 'not_found')) {
								return { ok: false, output: fail(describeFsError(error, path)) };
							}
						}
						checked = true;
						return { ok: true, approval: { ...need, diff: makeDiff('', content) } };
					},
					run: async (context) => {
						if (!context.approved) {
							return { ok: false, code: 'refused', text: need.refusal };
						}
						if (!checked) {
							return fail(`The new file ${path} was not checked first, so nothing was written.`);
						}
						try {
							await fs.write(path, content, null);
						} catch (error) {
							return writeFailure(error, path, true);
						}
						const lines = content === '' ? 0 : content.split('\n').length;
						return { ok: true, text: `Created ${path} (${plural(lines, 'line')}).` };
					},
				},
			};
		},
	};
}

/** The two tools that change the workspace. Every call needs the user's approval and fails closed without a way to ask. */
export function createEditTools(fs: FileSystemPort): Tool[] {
	return [createEditFileTool(fs), createWriteFileTool(fs)];
}
