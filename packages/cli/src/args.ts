import { KEY_PROVIDER_IDS, MODE_IDS, PROVIDER_IDS, isModeId, type ModeId, type ProviderId } from '@mittr/protocol';
import { EDITOR_ONLY_NOTICE } from '@mittr/host';

export interface Args {
	help: boolean;
	version: boolean;
	/** The prompt for one shot; `-` means read it from standard input. Undefined: an interactive session. */
	prompt?: string;
	mode?: ModeId;
	provider?: ProviderId;
	model?: string;
	/** Trust the folder for this run only. */
	trust: boolean;
	/** `false` when `--no-color` was given. */
	color?: false;
	/** `serve`: run the local server instead of a terminal session. */
	command?: 'serve';
	/** The port for `serve`; undefined means any free one. */
	port?: number;
}

export type ParsedArgs = { ok: true; args: Args } | { ok: false; message: string };

export const USAGE = `Usage:
  mittr                      start an interactive session in the current folder
  mittr -p "prompt"          answer one prompt and exit (use -p - to read the prompt from standard input)
  mittr serve [--port N]     start the local server (this computer only) and print its address

Options:
  --mode code|architect|debug   the mode to start in (default: code)
  --provider anthropic|openai-compatible
  --model NAME
  --trust                       trust this folder for this run only (nothing is saved)
  --port N                      the port for serve (default: any free one)
  --no-color                    no colors (NO_COLOR is honored too)
  -h, --help                    show this help
  -V, --version                 show the version

Settings come from ~/.config/mittr/config.json (read only). API keys come from the environment:
ANTHROPIC_API_KEY, and OPENAI_API_KEY (or the variable named by openaiCompatible.apiKeyEnv).
In a session, /help lists the commands, including /skill to attach one of the skills in .agents/skills/ to your next message.
In one-shot mode with no terminal, anything that needs your approval is rejected, and no skill is attached.`;

const fail = (message: string): ParsedArgs => ({ ok: false, message });

/** Reads the command line. Anything it does not understand is an error, never ignored. */
export function parseArgs(argv: readonly string[]): ParsedArgs {
	const args: Args = { help: false, version: false, trust: false };
	let start = 0;
	if (argv[0] === 'serve') {
		args.command = 'serve';
		start = 1;
	}
	for (let i = start; i < argv.length; i++) {
		const raw = argv[i];
		let name = raw;
		let inline: string | undefined;
		if (raw.startsWith('--') && raw.includes('=')) {
			name = raw.slice(0, raw.indexOf('='));
			inline = raw.slice(raw.indexOf('=') + 1);
		}
		const value = (): string | undefined => {
			if (inline !== undefined) {
				return inline;
			}
			const next = argv[i + 1];
			if (next === undefined || (next.startsWith('-') && next !== '-')) {
				return undefined;
			}
			i += 1;
			return next;
		};
		switch (name) {
			case '-h':
			case '--help':
				args.help = true;
				break;
			case '-V':
			case '--version':
				args.version = true;
				break;
			case '--trust':
				args.trust = true;
				break;
			case '--no-color':
				args.color = false;
				break;
			case '--port': {
				const text = value();
				const port = text !== undefined && /^[0-9]{1,5}$/.test(text) ? Number(text) : 0;
				if (args.command !== 'serve' || port < 1 || port > 65535) {
					return fail(args.command === 'serve' ? '--port must be a number from 1 to 65535.' : '--port is only for mittr serve.');
				}
				args.port = port;
				break;
			}
			case '-p':
			case '--print': {
				if (args.command === 'serve') {
					return fail('mittr serve does not take a prompt; the browser sends them.');
				}
				const prompt = value();
				if (prompt === undefined || (prompt.trim() === '' && prompt !== '-')) {
					return fail(`${name} needs a prompt.`);
				}
				args.prompt = prompt;
				break;
			}
			case '--mode': {
				const mode = value();
				if (!isModeId(mode)) {
					return fail(`--mode must be one of: ${MODE_IDS.join(', ')}.`);
				}
				args.mode = mode;
				break;
			}
			case '--provider': {
				const provider = value();
				if (provider === 'mittr') {
					return fail(`--provider mittr: ${EDITOR_ONLY_NOTICE}`);
				}
				if (!(KEY_PROVIDER_IDS as readonly string[]).includes(provider ?? '')) {
					return fail(`--provider must be one of: ${KEY_PROVIDER_IDS.join(', ')}.`);
				}
				args.provider = provider as ProviderId;
				break;
			}
			case '--model': {
				const model = value();
				if (model === undefined || model.trim() === '') {
					return fail('--model needs a name.');
				}
				args.model = model.trim();
				break;
			}
			default:
				return fail(raw.startsWith('-') ? `Unknown option: ${raw.slice(0, 40)}` : `Unexpected argument: ${raw.slice(0, 40)} (use -p "prompt" for a prompt).`);
		}
	}
	return { ok: true, args };
}
