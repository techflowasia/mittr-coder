import type { DiagnosticItem, DiagnosticsPort } from '../ports';
import { asObject, stringField, type Parsed } from './input';
import { checkWorkspacePath } from './path';
import { isSecretFileName } from './secret';
import type { Tool, ToolOutput } from './tool';

/** Most problems one call returns. */
export const DIAGNOSTICS_MAX_ITEMS = 50;
/** Longest message kept for one problem. */
export const DIAGNOSTICS_MAX_MESSAGE = 200;

type SeverityFilter = 'error' | 'warning' | 'all';
const SEVERITIES: readonly SeverityFilter[] = ['error', 'warning', 'all'];
const RANK: Record<DiagnosticItem['severity'], number> = { error: 0, warning: 1, info: 2, hint: 3 };

interface Input {
	path?: string;
	severity: SeverityFilter;
}

function parse(input: unknown): Parsed<Input> {
	const obj = asObject(input);
	if (!obj.ok) {
		return obj;
	}
	const rawPath = stringField(obj.value, 'path', false);
	if (!rawPath.ok) {
		return rawPath;
	}
	let path: string | undefined;
	if (rawPath.value !== undefined && rawPath.value.trim() !== '') {
		const checked = checkWorkspacePath(rawPath.value);
		if (!checked.ok) {
			return { ok: false, reason: checked.reason };
		}
		path = checked.path;
	}
	const severity = obj.value.severity === undefined || obj.value.severity === null ? 'warning' : obj.value.severity;
	if (typeof severity !== 'string' || !SEVERITIES.includes(severity as SeverityFilter)) {
		return { ok: false, reason: `"severity" must be one of: ${SEVERITIES.join(', ')}.` };
	}
	return { ok: true, value: { ...(path === undefined ? {} : { path }), severity: severity as SeverityFilter } };
}

const keeps = (severity: SeverityFilter, item: DiagnosticItem): boolean =>
	severity === 'all' ? true : severity === 'error' ? item.severity === 'error' : item.severity === 'error' || item.severity === 'warning';

function cut(message: string): string {
	const line = message.replace(/\s+/g, ' ').trim();
	return line.length > DIAGNOSTICS_MAX_MESSAGE ? `${line.slice(0, DIAGNOSTICS_MAX_MESSAGE)}… [cut]` : line;
}

function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

/** The editor's problems for a file or the whole workspace, read-only and without approval. */
export function createDiagnosticsTool(diagnostics: DiagnosticsPort): Tool {
	return {
		name: 'get_diagnostics',
		description:
			'Read the problems the editor reports (errors and warnings from language extensions and linters) for one file, or for the whole workspace when no path is given. Use it to find real problems instead of guessing. "severity" is "error" (errors only), "warning" (errors and warnings, the default), or "all". At most 50 problems are returned, errors first. If nothing is reported, that does not prove the code is correct: a language extension may not be running. Files that may contain secrets are left out.',
		inputSchema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'File path relative to the workspace root. Leave out for the whole workspace.' },
				severity: { type: 'string', enum: [...SEVERITIES], description: 'Which problems to return. Default "warning" (errors and warnings).' },
			},
		},
		risk: 'read',
		prepare(input) {
			const parsed = parse(input);
			if (!parsed.ok) {
				return { ok: false, reason: parsed.reason };
			}
			const { path, severity } = parsed.value;
			const summary = path === undefined ? 'Diagnostics for the workspace' : `Diagnostics for ${path}`;
			const scope = path ?? 'the workspace';
			return {
				ok: true,
				invocation: {
					summary,
					run: async (): Promise<ToolOutput> => {
						if (path !== undefined && isSecretFileName(path)) {
							return { ok: false, code: 'refused', text: `${path} is excluded because it may contain secrets, so its diagnostics cannot be read.` };
						}
						let items: DiagnosticItem[];
						try {
							items = await diagnostics.get(path === undefined ? {} : { path });
						} catch (error) {
							return { ok: false, text: `Could not read the diagnostics: ${error instanceof Error ? error.message : String(error)}` };
						}
						const kept = items.filter((i) => !isSecretFileName(i.path) && (path === undefined || i.path === path) && keeps(severity, i));
						if (kept.length === 0) {
							const what = severity === 'error' ? 'errors' : severity === 'warning' ? 'errors or warnings' : 'problems';
							return { ok: true, text: `No ${what} are reported for ${scope}. This does not prove the code is correct: a language extension that is not running reports nothing.` };
						}
						kept.sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.path.localeCompare(b.path) || a.line - b.line || a.column - b.column);
						const errors = kept.filter((i) => i.severity === 'error').length;
						const warnings = kept.filter((i) => i.severity === 'warning').length;
						const others = kept.length - errors - warnings;
						const shown = kept.slice(0, DIAGNOSTICS_MAX_ITEMS);
						const groups = new Map<string, string[]>();
						for (const item of shown) {
							const code = item.code !== undefined ? ` ${item.code}` : '';
							const source = item.source !== undefined ? ` [${item.source}${code}]` : code ? ` [${code.trim()}]` : '';
							const lines = groups.get(item.path) ?? [];
							lines.push(`  ${item.line}:${item.column} ${item.severity}: ${cut(item.message)}${source}`);
							groups.set(item.path, lines);
						}
						const counts = [plural(errors, 'error', 'errors'), plural(warnings, 'warning', 'warnings'), ...(others > 0 ? [`${others} other`] : [])].join(', ');
						const header = `Found ${plural(kept.length, 'problem', 'problems')} (${counts}) in ${scope}.${kept.length > shown.length ? ` Showing the first ${shown.length}.` : ''}`;
						const body = [...groups].map(([file, lines]) => `${file}\n${lines.join('\n')}`).join('\n');
						const more = kept.length > shown.length ? `\n[${kept.length - shown.length} more exist. Give a path to narrow the result.]` : '';
						return { ok: true, text: `${header}\n${body}${more}` };
					},
				},
			};
		},
	};
}
