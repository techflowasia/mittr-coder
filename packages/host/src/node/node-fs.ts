import * as fsp from 'fs/promises';
import * as path from 'path';
import {
	FileSystemError,
	IgnoreRules,
	matchesGlob,
	type DirEntry,
	type FileContent,
	type FileSystemPort,
	type SearchHit,
	type SearchQuery,
	type SearchResult,
} from '@mittr/core';
import type { RemovePort } from '../checkpoints';

export interface NodeFileSystemOptions {
	/** Files larger than this are skipped by search. */
	maxSearchFileBytes?: number;
	/** Search stops after looking at this many files and reports itself as incomplete. */
	maxSearchFiles?: number;
}

const DEFAULT_MAX_SEARCH_FILE_BYTES = 1_000_000;
const DEFAULT_MAX_SEARCH_FILES = 5_000;
const IGNORE_FILE_LIMIT = 1_000_000;
/** Longest text kept per search hit line; the tool cuts it further for the model. */
const HIT_LINE_LIMIT = 1_000;

function looksBinary(buffer: Uint8Array): boolean {
	const end = Math.min(buffer.length, 8000);
	for (let i = 0; i < end; i++) {
		if (buffer[i] === 0) {
			return true;
		}
	}
	return false;
}

function isInside(root: string, candidate: string): boolean {
	return candidate === root || candidate.startsWith(root.endsWith(path.sep) ? root : root + path.sep);
}

/** A file system for when no workspace folder is open: every call says so. */
export function noWorkspaceFileSystem(): FileSystemPort & RemovePort {
	const fail = async (): Promise<never> => {
		throw new FileSystemError('no_workspace', 'No workspace is open.');
	};
	return { read: fail, list: fail, search: fail, write: fail, remove: fail };
}

/**
 * The workspace on disk, for the read tools. No `vscode` import: it takes a root folder and enforces what only
 * the real file system can tell: a path that resolves outside the root through a link is refused, binary
 * content is flagged, and `.gitignore` files (the root's and nested ones) hide ignored entries and `.git`.
 * Not supported: global excludes and `.git/info/exclude`. Search does not follow links at all.
 */
export class NodeFileSystem implements FileSystemPort, RemovePort {
	private realRoot: string | undefined;
	private readonly maxSearchFileBytes: number;
	private readonly maxSearchFiles: number;

	constructor(
		private readonly root: string,
		options: NodeFileSystemOptions = {}
	) {
		this.maxSearchFileBytes = options.maxSearchFileBytes ?? DEFAULT_MAX_SEARCH_FILE_BYTES;
		this.maxSearchFiles = options.maxSearchFiles ?? DEFAULT_MAX_SEARCH_FILES;
	}

	async read(relative: string, options: { maxBytes: number }): Promise<FileContent> {
		const real = await this.resolve(relative);
		const stat = await fsp.stat(real);
		if (stat.isDirectory()) {
			throw new FileSystemError('is_a_directory', `${relative} is a folder.`);
		}
		// Opening a pipe or a device can block forever or never end, so only regular files are read.
		if (!stat.isFile()) {
			throw new FileSystemError('failed', `${relative} is not a regular file, so it cannot be read.`);
		}
		const handle = await fsp.open(real, 'r');
		try {
			const buffer = Buffer.alloc(options.maxBytes + 1);
			const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
			const truncated = bytesRead > options.maxBytes;
			const bytes = buffer.subarray(0, Math.min(bytesRead, options.maxBytes));
			if (looksBinary(bytes)) {
				return { text: '', binary: true, truncated };
			}
			return { text: bytes.toString('utf8'), binary: false, truncated };
		} finally {
			await handle.close();
		}
	}

	async list(dir: string): Promise<DirEntry[]> {
		const real = await this.resolve(dir);
		const stat = await fsp.stat(real);
		if (!stat.isDirectory()) {
			throw new FileSystemError('not_a_directory', `${dir} is a file, not a folder.`);
		}
		const rules = new IgnoreRules();
		// Ignore files apply from the folder they live in, so read the root's and each folder down to this one.
		const parts = dir === '' ? [] : dir.split('/');
		for (let depth = 0; depth <= parts.length; depth++) {
			await this.addIgnoreFile(rules, parts.slice(0, depth).join('/'));
		}
		const entries: DirEntry[] = [];
		for (const dirent of await fsp.readdir(real, { withFileTypes: true })) {
			let isDirectory = dirent.isDirectory();
			if (dirent.isSymbolicLink()) {
				isDirectory = await fsp.stat(path.join(real, dirent.name)).then((s) => s.isDirectory(), () => false);
			}
			const relative = dir === '' ? dirent.name : `${dir}/${dirent.name}`;
			if (!rules.isIgnored(relative, isDirectory)) {
				entries.push({ name: dirent.name, isDirectory });
			}
		}
		return entries;
	}

	async search(query: SearchQuery): Promise<SearchResult> {
		const realRoot = await this.getRealRoot();
		const needle = query.query.toLowerCase();
		const rules = new IgnoreRules();
		const hits: SearchHit[] = [];
		let scanned = 0;
		let incomplete = false;
		let moreExist = false;

		const walk = async (dir: string): Promise<boolean> => {
			// Returns false when the whole search should stop.
			await this.addIgnoreFile(rules, dir);
			const absolute = dir === '' ? realRoot : path.join(realRoot, ...dir.split('/'));
			let dirents;
			try {
				dirents = await fsp.readdir(absolute, { withFileTypes: true });
			} catch {
				return true;
			}
			dirents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
			for (const dirent of dirents) {
				if (query.signal?.aborted) {
					return false;
				}
				if (dirent.isSymbolicLink()) {
					continue; // never follow links while searching
				}
				const relative = dir === '' ? dirent.name : `${dir}/${dirent.name}`;
				if (dirent.isDirectory()) {
					if (rules.isIgnored(relative, true)) {
						continue;
					}
					if (!(await walk(relative))) {
						return false;
					}
					continue;
				}
				if (!dirent.isFile() || rules.isIgnored(relative, false) || query.exclude(relative)) {
					continue;
				}
				if (query.glob && !matchesGlob(query.glob, relative)) {
					continue;
				}
				if (scanned >= this.maxSearchFiles) {
					incomplete = true;
					return false;
				}
				scanned += 1;
				const text = await this.readForSearch(path.join(absolute, dirent.name));
				if (text === undefined) {
					continue;
				}
				const lines = text.split(/\r?\n/);
				for (let i = 0; i < lines.length; i++) {
					if (lines[i].toLowerCase().includes(needle)) {
						if (hits.length >= query.limit) {
							moreExist = true;
							return false;
						}
						hits.push({ path: relative, line: i + 1, text: lines[i].slice(0, HIT_LINE_LIMIT) });
					}
				}
			}
			return true;
		};

		await walk('');
		return { hits, moreExist, ...(incomplete ? { incomplete: true } : {}) };
	}

	async write(relative: string, text: string, expect: string | null): Promise<void> {
		const realRoot = await this.getRealRoot();
		const lexical = path.resolve(realRoot, ...relative.split('/').filter((s) => s !== ''));
		if (!isInside(realRoot, lexical)) {
			throw new FileSystemError('outside_workspace', `${relative} is outside the workspace.`);
		}
		const changed = new FileSystemError('changed', `${relative} is not as it was when the change was made.`);
		try {
			if (expect === null) {
				await this.createNew(realRoot, lexical, relative, text, changed);
				return;
			}
			const real = await this.resolve(relative);
			const bytes = await fsp.readFile(real);
			const current = bytes.toString('utf8');
			// Text that does not survive a round trip through UTF-8 would be damaged by writing it back.
			if (!Buffer.from(current, 'utf8').equals(bytes) || looksBinary(bytes)) {
				throw new FileSystemError('failed', `${relative} is not valid UTF-8 text, so it is not changed.`);
			}
			if (current !== expect) {
				throw changed;
			}
			await fsp.writeFile(real, text, 'utf8');
		} catch (error) {
			if (error instanceof FileSystemError) {
				throw error;
			}
			throw new FileSystemError('failed', `Could not write ${relative}.`);
		}
	}

	/**
	 * Deletes a file the assistant created, only if it is a plain file inside the workspace (a link is never
	 * followed or deleted) whose text is still exactly `expect`. Not part of the core port: no tool can reach it.
	 * A small window remains between the check and the delete.
	 */
	async remove(relative: string, expect: string): Promise<void> {
		const realRoot = await this.getRealRoot();
		const lexical = path.resolve(realRoot, ...relative.split('/').filter((s) => s !== ''));
		if (!isInside(realRoot, lexical)) {
			throw new FileSystemError('outside_workspace', `${relative} is outside the workspace.`);
		}
		const changed = new FileSystemError('changed', `${relative} is not as it was when the change was made.`);
		try {
			const stat = await fsp.lstat(lexical).catch((error: NodeJS.ErrnoException) => {
				throw error.code === 'ENOENT' || error.code === 'ENOTDIR' ? new FileSystemError('not_found', `Not found: ${relative}`) : error;
			});
			if (!stat.isFile()) {
				throw changed;
			}
			const real = await this.resolve(relative);
			if (real !== lexical) {
				// Something above the file is a link: the file is not where the assistant put it.
				throw changed;
			}
			const bytes = await fsp.readFile(real);
			if (looksBinary(bytes) || !Buffer.from(bytes.toString('utf8'), 'utf8').equals(bytes) || bytes.toString('utf8') !== expect) {
				throw changed;
			}
			await fsp.unlink(real);
		} catch (error) {
			if (error instanceof FileSystemError) {
				throw error;
			}
			throw new FileSystemError('failed', `Could not delete ${relative}.`);
		}
	}

	/** Creates a file that must not exist yet, and the folders above it, never leaving the workspace. */
	private async createNew(realRoot: string, lexical: string, relative: string, text: string, changed: FileSystemError): Promise<void> {
		// A link counts as existing, even one that points nowhere, so it is never written through.
		try {
			await fsp.lstat(lexical);
			throw changed;
		} catch (error) {
			if (error === changed) {
				throw error;
			}
			if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
				throw new FileSystemError('failed', `Could not check ${relative}.`);
			}
		}
		// The nearest folder that exists decides where the new folders would really go.
		let parent = path.dirname(lexical);
		for (;;) {
			try {
				const real = await fsp.realpath(parent);
				if (!isInside(realRoot, real)) {
					throw new FileSystemError('outside_workspace', `${relative} is outside the workspace.`);
				}
				if (!(await fsp.stat(real)).isDirectory()) {
					throw new FileSystemError('failed', `${path.relative(realRoot, parent).split(path.sep).join('/')} is a file, not a folder.`);
				}
				break;
			} catch (error) {
				if (error instanceof FileSystemError) {
					throw error;
				}
				const code = (error as NodeJS.ErrnoException).code;
				const next = path.dirname(parent);
				if ((code !== 'ENOENT' && code !== 'ENOTDIR') || next === parent) {
					throw new FileSystemError('failed', `Could not write ${relative}.`);
				}
				parent = next;
			}
		}
		await fsp.mkdir(path.dirname(lexical), { recursive: true });
		try {
			await fsp.writeFile(lexical, text, { encoding: 'utf8', flag: 'wx' });
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
				throw changed;
			}
			throw error;
		}
	}

	private async getRealRoot(): Promise<string> {
		if (!this.realRoot) {
			try {
				this.realRoot = await fsp.realpath(this.root);
			} catch {
				throw new FileSystemError('no_workspace', 'No workspace is open.');
			}
		}
		return this.realRoot;
	}

	/** Turns a workspace-relative path into a real path, refusing anything that ends up outside the root. */
	private async resolve(relative: string): Promise<string> {
		const realRoot = await this.getRealRoot();
		const lexical = path.resolve(realRoot, ...relative.split('/').filter((s) => s !== ''));
		if (!isInside(realRoot, lexical)) {
			throw new FileSystemError('outside_workspace', `${relative} is outside the workspace.`);
		}
		let real: string;
		try {
			real = await fsp.realpath(lexical);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT' || (error as NodeJS.ErrnoException).code === 'ENOTDIR') {
				throw new FileSystemError('not_found', `Not found: ${relative}`);
			}
			throw new FileSystemError('failed', `Could not open ${relative}.`);
		}
		if (!isInside(realRoot, real)) {
			throw new FileSystemError('outside_workspace', `${relative} is outside the workspace.`);
		}
		return real;
	}

	private async addIgnoreFile(rules: IgnoreRules, dir: string): Promise<void> {
		const file = path.join(await this.getRealRoot(), ...dir.split('/').filter((s) => s !== ''), '.gitignore');
		try {
			const handle = await fsp.open(file, 'r');
			try {
				const buffer = Buffer.alloc(IGNORE_FILE_LIMIT);
				const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
				rules.addFile(dir, buffer.subarray(0, bytesRead).toString('utf8'));
			} finally {
				await handle.close();
			}
		} catch {
			// No ignore file here, or it cannot be read: nothing to add.
		}
	}

	private async readForSearch(file: string): Promise<string | undefined> {
		try {
			const stat = await fsp.stat(file);
			if (stat.size > this.maxSearchFileBytes) {
				return undefined;
			}
			const buffer = await fsp.readFile(file);
			return looksBinary(buffer) ? undefined : buffer.toString('utf8');
		} catch {
			return undefined;
		}
	}
}
