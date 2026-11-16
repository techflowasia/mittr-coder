import * as fsp from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import type { FilesPort } from '../history-store';

/** A name this adapter will touch: a plain `.json` file name, never a path. */
const SAFE_NAME = /^[A-Za-z0-9_-]{1,64}\.json$/;

/**
 * The folder of saved conversations on disk. Only plain `<id>.json` names inside the folder are ever read,
 * written, or removed, so no id can reach another file. Writes replace a file as a whole or not at all.
 */
export class NodeFiles implements FilesPort {
	constructor(private readonly dir: string) {}

	async read(name: string, maxBytes: number): Promise<string | undefined> {
		if (!SAFE_NAME.test(name)) {
			return undefined;
		}
		const file = path.join(this.dir, name);
		try {
			const stat = await fsp.stat(file);
			if (!stat.isFile() || stat.size > maxBytes) {
				return undefined;
			}
			return await fsp.readFile(file, 'utf8');
		} catch {
			return undefined;
		}
	}

	async writeAtomic(name: string, text: string): Promise<void> {
		if (!SAFE_NAME.test(name)) {
			throw new Error('The file name is not valid.');
		}
		await fsp.mkdir(this.dir, { recursive: true });
		const temporary = path.join(this.dir, `${name}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`);
		try {
			await fsp.writeFile(temporary, text, 'utf8');
			await fsp.rename(temporary, path.join(this.dir, name));
		} catch (error) {
			await fsp.rm(temporary, { force: true });
			throw error;
		}
	}

	async remove(name: string): Promise<void> {
		if (!SAFE_NAME.test(name)) {
			return;
		}
		await fsp.rm(path.join(this.dir, name), { force: true });
	}

	async list(): Promise<string[]> {
		try {
			const entries = await fsp.readdir(this.dir, { withFileTypes: true });
			return entries.filter((e) => e.isFile()).map((e) => e.name);
		} catch {
			return [];
		}
	}
}
