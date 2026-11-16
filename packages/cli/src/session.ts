import * as fs from 'fs';
import { createCommandTool, createEditTools } from '@mittr/core';
import {
	ChatController,
	CheckpointStore,
	ConversationStore,
	CurrentWorkspaceFileSystem,
	CurrentWorkspaceTerminal,
	KeyStore,
	McpHost,
	NodeFiles,
	StdioMcpTransport,
	commandsSupported,
	createWorkspaceTools,
	readAutoApproveSettings,
	readMcpConfig,
	systemPromptFor,
	type ControllerDeps,
} from '@mittr/host';
import type { SetupIssue } from '@mittr/protocol';
import { historyEnabled, inspectFrom, settingsFrom, type ConfigData, type Overrides } from './config';
import { EnvSecrets, keyVariable, setupActions } from './env-secrets';
import { historyDir, type Environment } from './paths';
import { Renderer, type Sink } from './render';
import { stripControl } from './sanitize';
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

/** The controller with the command line's ports. Everything that needs an editor is simply absent. */
export function createSession(input: SessionInput): Session {
	const { env, cwd, config, trusted } = input;
	const holder: { repl?: Repl } = {};
	const describeSetup = (issue: SetupIssue): string => {
		switch (issue.kind) {
			case 'missing_key':
				return `No API key for ${issue.provider}. Set ${keyVariable(issue.provider, config)} in your environment.`;
			case 'missing_model':
				return `No model is set. Use --model NAME, or set "model" in ${input.configFile}.`;
			case 'missing_base_url':
				return `Set ${issue.setting.replace(/^mittrCoder\./, '')} in ${input.configFile}.`;
		}
	};
	const renderer = new Renderer({
		out: input.out,
		err: input.err,
		split: input.split,
		color: input.color,
		onPending: (pending) => void holder.repl?.answer(pending),
		describeSetup,
	});
	// No editor: nothing is open, so every file is read from and written to the disk.
	const files = new CurrentWorkspaceFileSystem(
		() => cwd,
		() => ({ get: () => undefined, replace: async () => 'not_open' as const })
	);
	const checkpoints = new CheckpointStore(() => `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
	const mcp = new McpHost({
		config: () => readMcpConfig(inspectFrom(config)),
		trusted: () => trusted,
		workspaceFolder: () => cwd,
		env,
		platformSupported: commandsSupported(),
		makeTransport: (server, folder, serverEnv) => new StdioMcpTransport({ command: server.command, args: server.args, cwd: folder, env: serverEnv }),
	});
	const historyOn = trusted && historyEnabled(config);
	let history: ControllerDeps['history'];
	if (historyOn) {
		const dir = historyDir(env, cwd);
		fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
		history = { store: new ConversationStore(new NodeFiles(dir)), enabled: () => historyEnabled(config), trusted: () => trusted };
	}
	const controller = new ChatController({
		panel: renderer,
		keys: new KeyStore(new EnvSecrets(env, config)),
		settings: settingsFrom(config, input.overrides),
		editor: { current: () => undefined },
		setup: setupActions(config, input.configFile, (line) => renderer.info(line)),
		providerDeps: { env },
		tools: createWorkspaceTools(files),
		changeTools: [...createEditTools(checkpoints.wrap(files)), ...(commandsSupported() ? [createCommandTool(new CurrentWorkspaceTerminal(() => cwd, env))] : [])],
		checkpoints: { store: checkpoints, files },
		mentions: { files: { list: async () => ({ paths: [], incomplete: false }) }, fs: files },
		...(history ? { history } : {}),
		autoApprove: { settings: () => readAutoApproveSettings(inspectFrom(config)), trusted: () => trusted },
		mcp,
		workspaceFolder: () => cwd,
		systemPrompt: systemPromptFor,
		log: { info: () => undefined },
		...input.controllerOverrides,
	});
	let closing: Promise<void> | undefined;
	return {
		controller,
		renderer,
		attach: (repl) => {
			holder.repl = repl;
		},
		close: () => {
			closing ??= (async () => {
				await controller.handle({ type: 'stop' });
				await controller.handle({ type: 'new_chat' });
				await mcp.dispose();
				controller.dispose();
			})().catch((error) => {
				renderer.info(`Could not close cleanly: ${stripControl(error instanceof Error ? error.message : String(error))}`);
			});
			return closing;
		},
	};
}
