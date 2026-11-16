import type { DiagnosticItem, DiagnosticsPort } from '../ports';

/** Scripted DiagnosticsPort for tests: returns what it was given (for the path asked, when one is asked) and records every request. */
export class FakeDiagnostics implements DiagnosticsPort {
	readonly requests: Array<{ path?: string }> = [];

	constructor(
		private readonly items: DiagnosticItem[],
		private readonly failure?: Error
	) {}

	async get(options: { path?: string }): Promise<DiagnosticItem[]> {
		this.requests.push(options);
		if (this.failure) {
			throw this.failure;
		}
		return this.items.filter((i) => options.path === undefined || i.path === options.path).map((i) => ({ ...i }));
	}
}
