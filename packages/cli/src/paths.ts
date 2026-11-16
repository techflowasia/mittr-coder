import * as os from 'os';
import * as path from 'path';
import { createHash } from 'crypto';

export type Environment = Record<string, string | undefined>;

const absolute = (value: string | undefined): string | undefined => (value && path.isAbsolute(value) ? value : undefined);

/** `$XDG_CONFIG_HOME/mittr`, or `~/.config/mittr`. */
export function configDir(env: Environment, home: string = os.homedir()): string {
	return path.join(absolute(env.XDG_CONFIG_HOME) ?? path.join(home, '.config'), 'mittr');
}

/** `$XDG_STATE_HOME/mittr`, or `~/.local/state/mittr`. */
export function stateDir(env: Environment, home: string = os.homedir()): string {
	return path.join(absolute(env.XDG_STATE_HOME) ?? path.join(home, '.local', 'state'), 'mittr');
}

/** Where the conversations of one folder are kept: a directory named by a hash of its real path. */
export function historyDir(env: Environment, folder: string, home: string = os.homedir()): string {
	const key = createHash('sha256').update(folder).digest('hex').slice(0, 16);
	return path.join(stateDir(env, home), key, 'conversations');
}
