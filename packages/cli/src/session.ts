import { createNodeController, describeSetupIssue, type ConfigData, type ControllerDeps, type Overrides, type ChatController, type Environment } from '@mittr/host';
import { Renderer, type Sink } from './render';
import type { Repl } from './repl';

export interface SessionInput {
	env: Environment;
	/** The real path of the folder the session works in. */
	cwd: string;
	configFile: string;
	config: ConfigData;
	overrides: Overrides;
	/** Whether the folder is trusted: auto-approve, MCP servers and saved history apply only when it is. */
	trusted: boolean;
	color: boolean;
	split: boolean;
	out: Sink;
	err: Sink;
	/** Replaceable in tests (a fake provider, a fetch). */
	controllerOverrides?: Partial<ControllerDeps>;
}

export interface Session {
	controller: ChatController;
	renderer: Renderer;
	/** Connects the terminal's prompts: requests the controller reports are asked through it. */
	attach(repl: Repl): void;
	/** Stops a running reply, saves the conversation, stops every MCP server. Safe to call twice. */
	close(): Promise<void>;
}

/** The shared controller with the terminal's renderer as its panel. */
export function createSession(input: SessionInput): Session {
	const holder: { repl?: Repl } = {};
	const renderer = new Renderer({
		out: input.out,
		err: input.err,
		split: input.split,
		color: input.color,
		onPending: (pending) => void holder.repl?.answer(pending),
		describeSetup: (issue) => describeSetupIssue(issue, input.config, input.configFile),
	});
	const { controller, close } = createNodeController({
		panel: renderer,
		env: input.env,
		cwd: input.cwd,
		configFile: input.configFile,
		config: input.config,
		overrides: input.overrides,
		trusted: input.trusted,
		say: (line) => renderer.info(line),
		...(input.controllerOverrides ? { controllerOverrides: input.controllerOverrides } : {}),
	});
	return {
		controller,
		renderer,
		attach: (repl) => {
			holder.repl = repl;
		},
		close,
	};
}
