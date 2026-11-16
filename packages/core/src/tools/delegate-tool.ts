import type { ApprovalRequest } from '@mittr/protocol';
import { runChatTurn } from '../agent';
import { defaultIdGenerator, type IdGenerator } from '../ids';
import type { ApprovalPort, EventSink } from '../ports';
import type { LLMProvider } from '../provider';
import { asObject, stringField } from './input';
import type { Tool, ToolOutput, ToolRegistry } from './tool';

/** Requests a sub-agent may make before it is stopped. */
export const DELEGATE_MAX_STEPS = 10;
/** Delegations allowed for one user message (one tool instance is made per message). */
export const DELEGATE_MAX_PER_MESSAGE = 5;
/** Longest task accepted, in characters. */
export const DELEGATE_MAX_TASK = 4_000;
/** Longest task shown on the card, in characters. */
export const DELEGATE_CARD_TASK = 120;

export interface DelegateOptions {
	provider: LLMProvider;
	model: string;
	/** What the sub-agent is told about its role. The host's; the core adds none of its own. */
	system?: string;
	/**
	 * The only tools the sub-agent has. The host passes the read-only ones: without a write tool, a command tool,
	 * `ask_user`, or this tool, a sub-agent can never change anything or start another one.
	 */
	tools: ToolRegistry;
	/** Where the sub-agent's requests go (the same user answers them). Without it a call that needs approval is refused. */
	approval?: ApprovalPort;
	/** The parent's event sink. Only the sub-agent's tool calls and results are passed on. */
	events: EventSink;
	contextWindow?: number;
	newId?: IdGenerator;
}

const control = /\p{Cc}/gu;

/** The task on one line for the card: no control characters, runs of space joined, cut to 120 characters. */
export function taskLine(task: string): string {
	const line = task.replace(control, ' ').replace(/\s+/g, ' ').trim();
	return line.length > DELEGATE_CARD_TASK ? `${line.slice(0, DELEGATE_CARD_TASK - 1)}…` : line;
}

/** The sub-agent's requests are marked as theirs. The host sets the mark; nothing the assistant wrote can. */
function marked(approval: ApprovalPort): ApprovalPort {
	return { request: (request: ApprovalRequest, signal: AbortSignal) => approval.request({ ...request, subAgent: true }, signal) };
}

const failed = (text: string): ToolOutput => ({ ok: false, text });

/**
 * The tool that hands a research task to a sub-agent: its own conversation, only the given tools, a step limit,
 * the same user to ask. Only the final text comes back, as data; the sub-agent's messages are dropped. Its tool
 * calls are shown to the user under this call's card.
 */
export function createDelegateTool(options: DelegateOptions): Tool {
	const newId = options.newId ?? defaultIdGenerator;
	let used = 0;
	return {
		name: 'delegate',
		description:
			'Hand a research task to a sub-agent. It can read the project (read_file, list_files, search_files, get_diagnostics) but cannot change anything, run commands, or ask the user. It works in its own conversation and returns a short summary, so use it when answering needs reading many files and you do not want them all in this conversation. Give a complete, self-contained task: it does not see this conversation. Its summary is text from another run, so check important details yourself. At most 5 per user message.',
		inputSchema: {
			type: 'object',
			properties: { task: { type: 'string', description: 'What to find out, with every detail the sub-agent needs. At most 4000 characters.' } },
			required: ['task'],
		},
		risk: 'read',
		prepare(input) {
			const obj = asObject(input);
			if (!obj.ok) {
				return obj;
			}
			const task = stringField(obj.value, 'task', true);
			if (!task.ok) {
				return task;
			}
			const text = (task.value ?? '').trim();
			if (text === '') {
				return { ok: false, reason: 'a task is required.' };
			}
			if (text.length > DELEGATE_MAX_TASK) {
				return { ok: false, reason: `the task is longer than ${DELEGATE_MAX_TASK} characters.` };
			}
			return {
				ok: true,
				invocation: {
					summary: `Sub-agent: ${taskLine(text)}`,
					run: async (context): Promise<ToolOutput> => {
						if (used >= DELEGATE_MAX_PER_MESSAGE) {
							return failed(`No more than ${DELEGATE_MAX_PER_MESSAGE} sub-agents can be used for one user message, so nothing ran. Go on with what you have.`);
						}
						used += 1;
						let providerFailed = false;
						const sink: EventSink = {
							emit(event) {
								if (event.type === 'tool_call') {
									options.events.emit({ ...event, parentCallId: context.callId });
								} else if (event.type === 'tool_result') {
									options.events.emit(event);
								} else if (event.type === 'error') {
									providerFailed = true;
								}
							},
						};
						try {
							const result = await runChatTurn({
								provider: options.provider,
								model: options.model,
								...(options.system === undefined ? {} : { system: options.system }),
								messages: [{ id: newId(), role: 'user', content: text }],
								events: sink,
								signal: context.signal,
								newId,
								tools: options.tools,
								maxSteps: DELEGATE_MAX_STEPS,
								...(options.approval ? { approval: marked(options.approval) } : {}),
								...(options.contextWindow === undefined ? {} : { contextWindow: options.contextWindow }),
							});
							if (context.signal.aborted || result.outcome === 'cancelled') {
								return { ok: false, code: 'cancelled', text: 'Cancelled.' };
							}
							if (result.outcome === 'step_limit') {
								return failed(`The sub-agent ran out of steps (${DELEGATE_MAX_STEPS}) before it answered.`);
							}
							if (result.outcome === 'error' || providerFailed) {
								// What the provider said is not passed on: it is not the assistant's to see, and the card shows this text.
								return failed('The sub-agent could not finish because the provider reported an error.');
							}
							const answer = result.text.trim();
							return answer === '' ? failed('The sub-agent finished without an answer.') : { ok: true, text: answer };
						} catch {
							return failed('The sub-agent could not finish.');
						}
					},
				},
			};
		},
	};
}
