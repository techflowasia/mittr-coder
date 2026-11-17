import * as fs from 'fs';
import * as path from 'path';
import { randomBytes } from 'crypto';
import { readOwnedFile } from './files';

export interface TrustList {
	folders: string[];
	/** Why the list was not used, when the file exists but is unsafe or invalid. */
	problem?: string;
}

/** The folders the user trusted. A file that is missing is an empty list; one that is unsafe is not used. */
export function loadTrust(file: string, uid?: number): TrustList {
	const read = readOwnedFile(file, uid);
	if (!read.ok) {
		return read.reason === 'missing' ? { folders: [] } : { folders: [], problem: read.message };
	}
	try {
		const parsed: unknown = JSON.parse(read.text);
		const folders = typeof parsed === 'object' && parsed !== null ? (parsed as { folders?: unknown }).folders : undefined;
		return { folders: Array.isArray(folders) ? folders.filter((f): f is string => typeof f === 'string' && path.isAbsolute(f)) : [] };
	} catch {
		return { folders: [], problem: `${file} is not valid JSON, so it was not used.` };
	}
}

/** Adds a folder to the list, creating the file owner-only. Written atomically. */
export function saveTrust(file: string, folder: string, uid?: number): void {
	const current = loadTrust(file, uid);
	if (current.problem) {
		throw new Error(current.problem);
	}
	if (current.folders.includes(folder)) {
		return;
	}
	fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
	const temporary = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
	fs.writeFileSync(temporary, `${JSON.stringify({ folders: [...current.folders, folder] }, null, 2)}\n`, { mode: 0o600 });
	fs.renameSync(temporary, file);
}

export type TrustDecision = { trusted: boolean; via: 'list' | 'flag' | 'asked' | 'none'; note?: string };

export interface ResolveTrustOptions {
	/** The real path of the folder. Only an exact entry counts, never a parent. */
	folder: string;
	file: string;
	/** `--trust`: for this run only, nothing saved. */
	flag: boolean;
	/** Asks the user; undefined when there is nobody to ask. */
	ask?: () => Promise<boolean>;
	uid?: number;
}

/** Whether the folder is trusted, and how that was decided. */
export async function resolveTrust(options: ResolveTrustOptions): Promise<TrustDecision> {
	const list = loadTrust(options.file, options.uid);
	const problem = list.problem ? { note: list.problem } : {};
	if (list.folders.includes(options.folder)) {
		return { trusted: true, via: 'list', ...problem };
	}
	if (options.flag) {
		return { trusted: true, via: 'flag', ...problem };
	}
	if (!options.ask) {
		return { trusted: false, via: 'none', note: list.problem ?? 'This folder is not trusted, so auto-approve, MCP servers and saved history are off. Use --trust to trust it for this run.' };
	}
	if (await options.ask()) {
		if (!list.problem) {
			saveTrust(options.file, options.folder, options.uid);
		}
		return { trusted: true, via: 'asked', ...problem };
	}
	return { trusted: false, via: 'none', note: 'This folder is not trusted, so auto-approve, MCP servers and saved history are off.' };
}
