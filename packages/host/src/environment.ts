/** An environment as the host process has it: names to values, some possibly unset. */
export type Environment = Record<string, string | undefined>;

const ALLOWED = new Set(['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'TZ', 'TMPDIR']);

/**
 * The environment a command gets: built from nothing, with only a short list of harmless variables copied from
 * `source`. API keys, tokens, and everything else in the editor's environment are left out. Names cannot be
 * listed one by one (`NPM_TOKEN`, `AWS_*`, `GITHUB_TOKEN`, the provider's own), so this is an allow-list.
 */
export function commandEnvironment(source: Environment): Record<string, string> {
	const env: Record<string, string> = {};
	for (const [name, value] of Object.entries(source)) {
		if (value !== undefined && (ALLOWED.has(name) || name.startsWith('LC_'))) {
			env[name] = value;
		}
	}
	env.TERM = 'dumb';
	env.NO_COLOR = '1';
	env.CI = '1';
	return env;
}

/** The environment a server gets: the same allow-list commands get, plus only the variables its entry names. */
export function serverEnvironment(source: Environment, inheritEnv: readonly string[]): Record<string, string> {
	const env = commandEnvironment(source);
	for (const name of inheritEnv) {
		const value = source[name];
		if (value !== undefined) {
			env[name] = value;
		}
	}
	return env;
}
