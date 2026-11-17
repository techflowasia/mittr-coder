import type { FileSystemPort } from '@mittr/core';
import type { FileListPort } from './ports';

export interface FileListerOptions {
	/** Most files listed; the walk stops there and the list is marked incomplete. */
	maxFiles?: number;
	/** Most folders entered. */
	maxDirs?: number;
	/** Deepest folder level entered (the root is level 0). */
	maxDepth?: number;
	/** Longest the walk may take, in milliseconds. */
	maxMs?: number;
	/** How long a finished list is reused. */
	cacheMs?: number;
	/** The clock, replaceable in tests. */
	now?: () => number;
}

export const LIST_MAX_FILES = 2_000;
const MAX_DIRS = 2_000;
const MAX_DEPTH = 12;
const MAX_MS = 2_000;
const CACHE_MS = 5_000;
/** Folders that are never worth walking: what the picker would not offer anyway. */
const SKIPPED = new Set(['node_modules', '.git']);

/**
 * The workspace's files for the `@` picker, for a host with no editor. It walks a file system port breadth first,
 * so it stays inside the folder, follows real paths and honors ignore files exactly as the read tools do. The walk
 * is bounded in files, folders, depth and time; when a bound stops it the list is marked incomplete. A folder that
 * cannot be entered is skipped. A finished list is reused for a few seconds.
 */
export class FileSystemLister implements FileListPort {
	private cache: { at: number; value: { paths: string[]; incomplete: boolean } } | undefined;
	private running: Promise<{ paths: string[]; incomplete: boolean }> | undefined;
	private readonly maxFiles: number;
	private readonly maxDirs: number;
	private readonly maxDepth: number;
	private readonly maxMs: number;
	private readonly cacheMs: number;
	private readonly now: () => number;

	constructor(
		private readonly fs: FileSystemPort,
		options: FileListerOptions = {}
	) {
		this.maxFiles = options.maxFiles ?? LIST_MAX_FILES;
		this.maxDirs = options.maxDirs ?? MAX_DIRS;
		this.maxDepth = options.maxDepth ?? MAX_DEPTH;
		this.maxMs = options.maxMs ?? MAX_MS;
		this.cacheMs = options.cacheMs ?? CACHE_MS;
		this.now = options.now ?? Date.now;
	}

	async list(): Promise<{ paths: string[]; incomplete: boolean }> {
		if (this.cache && this.now() - this.cache.at < this.cacheMs) {
			return this.cache.value;
		}
		this.running ??= this.walk().finally(() => {
			this.running = undefined;
		});
		const value = await this.running;
		this.cache = { at: this.now(), value };
		return value;
	}

	private async walk(): Promise<{ paths: string[]; incomplete: boolean }> {
		const started = this.now();
		const paths: string[] = [];
		let incomplete = false;
		let dirs = 0;
		const queue: Array<{ dir: string; depth: number }> = [{ dir: '', depth: 0 }];
		for (let next = 0; next < queue.length; next++) {
			const { dir, depth } = queue[next];
			if (dirs >= this.maxDirs || this.now() - started > this.maxMs) {
				incomplete = true;
				break;
			}
			dirs += 1;
			let entries;
			try {
				entries = await this.fs.list(dir);
			} catch {
				continue; // a folder that cannot be entered (outside the root, no permission, gone) is skipped
			}
			entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
			for (const entry of entries) {
				const path = dir === '' ? entry.name : `${dir}/${entry.name}`;
				if (entry.isDirectory) {
					if (SKIPPED.has(entry.name)) {
						continue;
					}
					if (depth >= this.maxDepth) {
						incomplete = true;
					} else {
						queue.push({ dir: path, depth: depth + 1 });
					}
				} else {
					if (paths.length >= this.maxFiles) {
						incomplete = true;
						return { paths, incomplete };
					}
					paths.push(path);
				}
			}
		}
		return { paths, incomplete };
	}
}
