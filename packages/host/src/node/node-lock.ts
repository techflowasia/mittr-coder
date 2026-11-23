import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import type { LockPort } from '../ports';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * A lock shared by every editor window of the user, kept as one file in a folder they all see (the editor's global
 * storage). The file is created exclusively, so only one window holds it. It holds a random token that only its owner
 * knows, so a window releases only a lock it still owns. A lock whose file is older than `staleAfterMs` was left by a
 * window that closed or crashed and is taken over.
 *
 * Taking over is a rename, so of two windows that find the same stale file only one moves it. There is a narrow gap
 * (a second window moving a lock the first has just re-created); the session reads its stored tokens again after it
 * has the lock, so a lost race costs at most one extra refresh and never an invalid token.
 */
export class FileLock implements LockPort {
	constructor(
		private readonly file: string,
		private readonly pollMs = 100
	) {}

	async acquire(options: { timeoutMs: number; staleAfterMs: number }): Promise<(() => Promise<void>) | undefined> {
		await fs.mkdir(path.dirname(this.file), { recursive: true });
		const token = randomBytes(16).toString('hex');
		const deadline = Date.now() + options.timeoutMs;
		for (;;) {
			if (await this.tryCreate(token)) {
				return () => this.release(token);
			}
			await this.takeOverIfStale(options.staleAfterMs);
			if (Date.now() >= deadline) {
				return undefined;
			}
			await sleep(this.pollMs);
		}
	}

	private async tryCreate(token: string): Promise<boolean> {
		let handle: fs.FileHandle | undefined;
		try {
			handle = await fs.open(this.file, 'wx');
			await handle.writeFile(token);
			return true;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
				return false;
			}
			throw error;
		} finally {
			await handle?.close();
		}
	}

	private async isStale(file: string, staleAfterMs: number): Promise<boolean> {
		try {
			return Date.now() - (await fs.stat(file)).mtimeMs > staleAfterMs;
		} catch {
			return false;
		}
	}

	private async takeOverIfStale(staleAfterMs: number): Promise<void> {
		if (!(await this.isStale(this.file, staleAfterMs))) {
			return;
		}
		const moved = `${this.file}.stale-${randomBytes(6).toString('hex')}`;
		try {
			await fs.rename(this.file, moved);
		} catch {
			return; // another window moved it first
		}
		if (await this.isStale(moved, staleAfterMs)) {
			await fs.rm(moved, { force: true });
			return;
		}
		// What was moved was a fresh lock another window had just made. Put it back unless a newer one exists.
		try {
			await fs.link(moved, this.file);
		} catch {
			// a newer lock exists, or links are not possible here; the moved file is of no use either way
		}
		await fs.rm(moved, { force: true });
	}

	private async release(token: string): Promise<void> {
		try {
			if ((await fs.readFile(this.file, 'utf8')) === token) {
				await fs.rm(this.file, { force: true });
			}
		} catch {
			// already gone
		}
	}
}
