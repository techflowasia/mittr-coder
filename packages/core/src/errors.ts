export type ProviderErrorCategory =
	| 'authentication'
	| 'rate_limit'
	| 'invalid_request'
	| 'server'
	| 'network'
	| 'unknown';

/** A failure reported by an LLM provider adapter. The message never contains the API key. */
export class ProviderError extends Error {
	readonly category: ProviderErrorCategory;
	readonly status?: number;

	constructor(category: ProviderErrorCategory, message: string, options?: { status?: number; cause?: unknown }) {
		super(message, options?.cause === undefined ? undefined : { cause: options.cause });
		this.name = 'ProviderError';
		this.category = category;
		this.status = options?.status;
	}
}

/** Invalid or missing adapter configuration (for example an insecure base URL). Raised at creation time. */
export class ConfigurationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ConfigurationError';
	}
}

export type FileSystemErrorCode = 'not_found' | 'not_a_directory' | 'is_a_directory' | 'outside_workspace' | 'no_workspace' | 'changed' | 'failed';

/** A file-system failure a host adapter reports to the tools. Messages are safe to show to the model. */
export class FileSystemError extends Error {
	readonly code: FileSystemErrorCode;

	constructor(code: FileSystemErrorCode, message: string) {
		super(message);
		this.name = 'FileSystemError';
		this.code = code;
	}
}

/** A command could not be started. The message is safe to show to the model. */
export class TerminalError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'TerminalError';
	}
}
