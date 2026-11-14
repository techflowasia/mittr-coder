import { FileSystemError } from '../errors';
import type { DirEntry, FileContent, FileEdit, FileSystemPort, SearchHit, SearchQuery, SearchResult } from '../ports';
import { matchesGlob } from '../tools/glob';
import { IgnoreRules } from '../tools/ignore';

export interface FakeFileSystemOptions {
	/** Workspace-relative path to file text. */
	files: Record<string, string>;
	/** Paths to report as binary. */
	binary?: string[];
	/** Text of the root `.gitignore`; ignored entries are left out of list and search, as a real adapter does. */
	gitignore?: string;
}

/** In-memory FileSystemPort for tests. Records every call so tests can assert what was (not) touched. */
export class FakeFileSystem implements FileSystemPort {
	readonly calls: Array<{ method: 'read' | 'list' | 'search' | 'applyEdit'; path: string }> = [];
	private readonly files: Map<string, string>;
	private readonly binary: Set<string>;
	private readonly ignore = new IgnoreRules();

	constructor(options: FakeFileSystemOptions) {
		this.files = new Map(Object.entries(options.files));
		this.binary = new Set(options.binary ?? []);
		if (options.gitignore) {
			this.ignore.addFile('', options.gitignore);
		}
	}

	async read(path: string, options: { maxBytes: number }): Promise<FileContent> {
		this.calls.push({ method: 'read', path });
		const text = this.files.get(path);
		if (text === undefined) {
			throw new FileSystemError(this.isDirectory(path) ? 'is_a_directory' : 'not_found', this.isDirectory(path) ? `${path} is a folder.` : `File not found: ${path}`);
		}
		if (this.binary.has(path)) {
			return { text: '', binary: true, truncated: false };
		}
		return text.length > options.maxBytes
			? { text: text.slice(0, options.maxBytes), binary: false, truncated: true }
			: { text, binary: false, truncated: false };
	}

	async list(dir: string): Promise<DirEntry[]> {
		this.calls.push({ method: 'list', path: dir });
		if (this.files.has(dir)) {
			throw new FileSystemError('not_a_directory', `${dir} is a file, not a folder.`);
		}
		if (dir !== '' && !this.isDirectory(dir)) {
			throw new FileSystemError('not_found', `Folder not found: ${dir}`);
		}
		const prefix = dir === '' ? '' : `${dir}/`;
		const entries = new Map<string, boolean>();
		for (const path of this.files.keys()) {
			if (!path.startsWith(prefix)) {
				continue;
			}
			const rest = path.slice(prefix.length);
			const slash = rest.indexOf('/');
			const name = slash === -1 ? rest : rest.slice(0, slash);
			const isDirectory = slash !== -1;
			if (!this.ignore.isIgnored(prefix + name, isDirectory)) {
				entries.set(name, isDirectory || entries.get(name) === true);
			}
		}
		return [...entries].map(([name, isDirectory]) => ({ name, isDirectory }));
	}

	async search(query: SearchQuery): Promise<SearchResult> {
		this.calls.push({ method: 'search', path: query.query });
		const needle = query.query.toLowerCase();
		const hits: SearchHit[] = [];
		for (const [path, text] of this.files) {
			if (this.ignore.isIgnored(path, false) || this.binary.has(path) || query.exclude(path)) {
				continue;
			}
			if (query.glob && !matchesGlob(query.glob, path)) {
				continue;
			}
			const lines = text.split('\n');
			for (let i = 0; i < lines.length; i++) {
				if (lines[i].toLowerCase().includes(needle)) {
					if (hits.length === query.limit) {
						return { hits, moreExist: true };
					}
					hits.push({ path, line: i + 1, text: lines[i] });
				}
			}
		}
		return { hits, moreExist: false };
	}

	async applyEdit(edit: FileEdit): Promise<void> {
		this.calls.push({ method: 'applyEdit', path: edit.path });
		throw new FileSystemError('failed', 'FakeFileSystem does not apply edits.');
	}

	private isDirectory(path: string): boolean {
		const prefix = `${path}/`;
		return [...this.files.keys()].some((p) => p.startsWith(prefix));
	}
}
