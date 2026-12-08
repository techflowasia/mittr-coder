import { createEditTools, EDIT_FILE_MAX_BYTES, isSecretFileName, prepareCall, ToolRegistry, WRITE_FILE_MAX_CHARS, type FileSystemPort, type PreparedCall } from '@mittr/core';
import type { ApprovalRequest, ToolCall } from '@mittr/protocol';

export const RECOVERY_MAX_CHARS = 2_500_000;
export interface RecoveryRecord {
	version: 1;
	workspace: string;
	call: ToolCall;
	/** Exact original text, not merely a potentially shortened diff. */
	before: string | null;
	diff: string;
}
export interface RecoveryEntry { id: string; record: RecoveryRecord }
export interface ApprovalRecoveryStore {
	load(): Promise<RecoveryEntry[]>;
	save(record: RecoveryRecord): Promise<string>;
	/** Atomic single-owner claim, comparing the stored record before permitting execution. */
	consume(entry: RecoveryEntry): Promise<boolean>;
}
export interface ApprovalRecoveryDeps {
	store: ApprovalRecoveryStore;
	files: FileSystemPort;
	workspace: () => string | undefined;
}

/** Storage is untrusted. Reconstruct only narrowly allowed inputs, never executable metadata. */
export function parseRecovery(raw: unknown): RecoveryRecord | undefined {
	if (!raw || typeof raw !== 'object' || JSON.stringify(raw).length > RECOVERY_MAX_CHARS) { return undefined; }
	const r = raw as Partial<RecoveryRecord>;
	if (r.version !== 1 || typeof r.workspace !== 'string' || !r.workspace || r.workspace.length > 10_000 ||
		!(r.before === null || (typeof r.before === 'string' && r.before.length <= EDIT_FILE_MAX_BYTES)) || typeof r.diff !== 'string' ||
		!r.call || typeof r.call.id !== 'string' || !r.call.id || r.call.id.length > 500 ||
		!['edit_file', 'write_file'].includes(r.call.name)) { return undefined; }
	const input = r.call.input as Record<string, unknown> | undefined;
	if (!input || typeof input !== 'object' || typeof input.path !== 'string' || isSecretFileName(input.path)) { return undefined; }
	if (!input.path || input.path.startsWith('/') || input.path.includes('\\') || input.path.includes('\0') || input.path.split('/').some((p) => p === '..' || p === '.') || /^[A-Za-z]:/.test(input.path)) { return undefined; }
	const keys = r.call.name === 'write_file' ? ['path', 'content'] : ['path', 'search', 'replace'];
	if (Object.keys(input).some((key) => !keys.includes(key)) || keys.some((key) => typeof input[key] !== 'string')) { return undefined; }
	// Core caps create content, but not edit search/replace; the journal's total limit bounds those.
	if (r.call.name === 'write_file' && (input.content as string).length > WRITE_FILE_MAX_CHARS) { return undefined; }
	if ((r.call.name === 'write_file') !== (r.before === null)) { return undefined; }
	return { version: 1, workspace: r.workspace, call: { id: r.call.id, name: r.call.name, input: Object.fromEntries(keys.map((key) => [key, input[key]])) }, before: r.before, diff: r.diff };
}

export async function captureRecovery(deps: ApprovalRecoveryDeps, call: ToolCall, request: ApprovalRequest): Promise<RecoveryRecord | undefined> {
	if (request.subAgent || !request.change || !['write_file', 'edit_file'].includes(call.name)) { return undefined; }
	const workspace = deps.workspace();
	if (!workspace) { throw new Error('No workspace for approval recovery.'); }
	const path = (call.input as { path?: unknown })?.path;
	if (typeof path !== 'string' || isSecretFileName(path)) { return undefined; }
	let before: string | null = null;
	if (call.name === 'edit_file') {
		const content = await deps.files.read(path, { maxBytes: EDIT_FILE_MAX_BYTES });
		if (content.binary || content.truncated) { throw new Error('Cannot preserve this file proposal.'); }
		before = content.text;
	}
	const record = parseRecovery({ version: 1, workspace, call, before, diff: JSON.stringify(request.diff) });
	if (!record) { throw new Error('File proposal exceeds recovery limits.'); }
	return record;
}

/** Prepare/review are read-only. No tool run or provider request occurs here. */
export async function reviewRecovery(deps: ApprovalRecoveryDeps, record: RecoveryRecord, signal: AbortSignal): Promise<{ prepared: PreparedCall; request: ApprovalRequest }> {
	if (deps.workspace() !== record.workspace) { throw new Error('The recovery workspace changed.'); }
	const path = (record.call.input as { path: string }).path;
	if (record.before !== null) {
		const current = await deps.files.read(path, { maxBytes: EDIT_FILE_MAX_BYTES });
		if (current.binary || current.truncated || current.text !== record.before) { throw new Error('The file changed while approval was interrupted.'); }
	}
	const prepared = prepareCall(new ToolRegistry(createEditTools(deps.files)), record.call);
	if (!prepared.approval || !prepared.review) { throw new Error('Unsupported recovered proposal.'); }
	const review = await prepared.review({ signal });
	if (!review.ok || JSON.stringify(review.approval.diff) !== record.diff) { throw new Error('The recovered proposal is stale or no longer valid.'); }
	if (record.before !== null) {
		const current = await deps.files.read(path, { maxBytes: EDIT_FILE_MAX_BYTES });
		if (current.binary || current.truncated || current.text !== record.before) { throw new Error('The file changed during recovery review.'); }
	}
	return { prepared, request: { ...review.approval, id: '', callId: record.call.id, risk: 'write' } };
}
