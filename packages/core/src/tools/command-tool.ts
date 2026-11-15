import type { TerminalPort } from '../ports';
import { COMMAND_DEFAULT_TIMEOUT_SECONDS, COMMAND_MAX_CHARS, COMMAND_MAX_TIMEOUT_SECONDS, checkCommand, checkTimeoutSeconds, commandTitle, describeOutcome } from './command';
import { asObject } from './input';
import type { ApprovalNeed, Tool } from './tool';

/**
 * The tool that runs a shell command. Every call needs the user's approval, shown with the exact text, and the
 * call fails closed without a way to ask. The terminal decides the environment and the folder.
 */
export function createCommandTool(terminal: TerminalPort): Tool {
	return {
		name: 'run_command',
		description: `Run one shell command in the workspace folder and get its exit code and output. The user sees the exact command and must approve it. The command gets no input, so it must not wait for any, and it is stopped after the time limit (default ${COMMAND_DEFAULT_TIMEOUT_SECONDS} seconds, at most ${COMMAND_MAX_TIMEOUT_SECONDS}). It does not see API keys or other secrets from the environment. Do not start programs that never finish, such as servers or watchers. At most ${COMMAND_MAX_CHARS} characters, plain text.`,
		inputSchema: {
			type: 'object',
			properties: {
				command: { type: 'string', description: 'The shell command to run, for example "npm test".' },
				timeoutSeconds: { type: 'integer', minimum: 1, maximum: COMMAND_MAX_TIMEOUT_SECONDS, description: `Time limit in seconds. Default ${COMMAND_DEFAULT_TIMEOUT_SECONDS}.` },
			},
			required: ['command'],
		},
		risk: 'exec',
		prepare(input) {
			const obj = asObject(input);
			if (!obj.ok) {
				return { ok: false, reason: obj.reason };
			}
			const command = checkCommand(obj.value.command === undefined || obj.value.command === null ? '' : obj.value.command);
			if (!command.ok) {
				return { ok: false, reason: command.reason };
			}
			const timeout = checkTimeoutSeconds(obj.value.timeoutSeconds);
			if (!timeout.ok) {
				return { ok: false, reason: timeout.reason };
			}
			const text = command.value;
			const timeoutSeconds = timeout.value;
			const summary = commandTitle(text);
			const need: ApprovalNeed = {
				kind: 'run_command',
				summary,
				command: { text, timeoutSeconds },
				refusal: 'Nobody can approve this, so the command was not run.',
			};
			return {
				ok: true,
				invocation: {
					summary,
					approval: need,
					run: async (context) => {
						if (!context.approved) {
							return { ok: false, code: 'refused', text: need.refusal };
						}
						let result;
						try {
							result = await terminal.run(text, { timeoutMs: timeoutSeconds * 1000, signal: context.signal });
						} catch (error) {
							return { ok: false, text: `The command could not be started: ${error instanceof Error ? error.message : String(error)}` };
						}
						const described = describeOutcome(result, timeoutSeconds);
						// The card shows how it ended, never the output: the output is data and goes only to the assistant.
						return { ok: described.ok, text: described.text, reason: described.status, ...(described.cancelled ? { code: 'cancelled' as const } : {}) };
					},
				},
			};
		},
	};
}
