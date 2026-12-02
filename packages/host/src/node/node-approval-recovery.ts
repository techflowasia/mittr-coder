import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { parseRecovery, RECOVERY_MAX_CHARS, type ApprovalRecoveryStore, type RecoveryEntry, type RecoveryRecord } from '../approval-recovery';

const ID = /^[a-f0-9-]{36}$/;
export class NodeApprovalRecoveryStore implements ApprovalRecoveryStore {
	constructor(private readonly directory: string) {}
	async save(record: RecoveryRecord): Promise<string> {
		if (!parseRecovery(record)) { throw new Error('Invalid recovery record.'); }
		await fs.mkdir(this.directory, { recursive: true, mode: 0o700 });
		const id = randomUUID();
		const temporary = path.join(this.directory, `${id}.tmp`);
		try {
			const handle = await fs.open(temporary, 'wx', 0o600);
			try { await handle.writeFile(JSON.stringify(record), 'utf8'); await handle.sync(); } finally { await handle.close(); }
			await fs.rename(temporary, path.join(this.directory, `${id}.json`));
			await this.syncDirectory();
		} finally {
			await fs.rm(temporary, { force: true });
		}
		return id;
	}
	async load(): Promise<RecoveryEntry[]> {
		let names: string[];
		try { names = await fs.readdir(this.directory); } catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') { return []; }
			throw error;
		}
		const entries: RecoveryEntry[] = [];
		for (const name of names.filter((n) => n.endsWith('.json') && ID.test(n.slice(0, -5))).sort().slice(0, 50)) {
			const record = await this.read(path.join(this.directory, name));
			if (record) { entries.push({ id: name.slice(0, -5), record }); }
		}
		return entries;
	}
	async consume(entry: RecoveryEntry): Promise<boolean> {
		if (!ID.test(entry.id)) { return false; }
		const claimed = path.join(this.directory, `${entry.id}.claimed`);
		try { await fs.rename(path.join(this.directory, `${entry.id}.json`), claimed); } catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') { return false; }
			throw error;
		}
		// Claimed files are never replayed, including when the process dies before cleanup.
		await this.syncDirectory();
		const stored = await this.read(claimed);
		await fs.rm(claimed, { force: true });
		await this.syncDirectory();
		return !!stored && JSON.stringify(stored) === JSON.stringify(parseRecovery(entry.record));
	}
	private async read(file: string): Promise<RecoveryRecord | undefined> {
		try {
			const stat = await fs.lstat(file);
			if (!stat.isFile() || stat.size > RECOVERY_MAX_CHARS * 4) { return undefined; }
			return parseRecovery(JSON.parse(await fs.readFile(file, 'utf8')));
		} catch { return undefined; }
	}
	private async syncDirectory(): Promise<void> {
		const handle = await fs.open(this.directory, 'r');
		try { await handle.sync(); } finally { await handle.close(); }
	}
}
