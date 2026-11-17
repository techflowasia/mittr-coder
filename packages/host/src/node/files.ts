import * as fs from 'fs';

export type Checked = { ok: true; text: string } | { ok: false; reason: 'missing' | 'unsafe' | 'unreadable'; message: string };

/**
 * Reads a file that holds the user's own settings or trust decisions, but only if it is safe to rely on: a regular
 * file (a link is followed to what it points at), owned by the current user, that no one else can write. A file
 * others can change could be used to turn on auto-approve, start programs, or trust a folder behind the user's back.
 */
export function readOwnedFile(file: string, uid: number | undefined = process.getuid?.()): Checked {
	let real: string;
	try {
		real = fs.realpathSync(file);
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === 'ENOENT'
			? { ok: false, reason: 'missing', message: `${file} does not exist.` }
			: { ok: false, reason: 'unreadable', message: `${file} could not be read.` };
	}
	try {
		const stat = fs.statSync(real);
		if (!stat.isFile()) {
			return { ok: false, reason: 'unsafe', message: `${file} is not a regular file.` };
		}
		if (uid !== undefined && stat.uid !== uid) {
			return { ok: false, reason: 'unsafe', message: `${file} is not owned by you. Fix it with: chown $USER ${file}` };
		}
		if ((stat.mode & 0o022) !== 0) {
			return { ok: false, reason: 'unsafe', message: `${file} can be changed by other users. Fix it with: chmod go-w ${file}` };
		}
		return { ok: true, text: fs.readFileSync(real, 'utf8') };
	} catch {
		return { ok: false, reason: 'unreadable', message: `${file} could not be read.` };
	}
}
