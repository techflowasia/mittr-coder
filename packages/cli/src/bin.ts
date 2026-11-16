#!/usr/bin/env node
import { main } from './run';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const version: string = (require('../package.json') as { version: string }).version;

main(process.argv.slice(2), {
	stdin: process.stdin,
	stdout: process.stdout,
	stderr: process.stderr,
	env: process.env,
	cwd: process.cwd(),
	platform: process.platform,
	version,
	onSignal: (signal, handler) => {
		process.on(signal, handler);
		return () => void process.off(signal, handler);
	},
	exit: (code) => process.exit(code),
	uid: process.getuid?.(),
}).then(
	(code) => process.exit(code),
	(error: unknown) => {
		process.stderr.write(`mittr: ${error instanceof Error ? error.message : String(error)}\n`);
		process.exit(1);
	}
);
