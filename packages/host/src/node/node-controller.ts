import * as fs from 'fs';
import { createCommandTool, createEditTools } from '@mittr/core';
import { readAutoApproveSettings } from '../auto-approve';
import { CheckpointStore } from '../checkpoints';
import { FileSystemLister } from '../file-lister';
import { ChatController, type ControllerDeps } from '../controller';
import { KeyStore } from '../keys';
import { ConversationStore } from '../history-store';
import { readMcpConfig } from '../mcp-config';
import { McpHost } from '../mcp-host';
import { systemPromptFor } from '../modes';
import type { PanelPort } from '../ports';
import type { Environment } from '../environment';
import { historyEnabled, inspectFrom, settingsFrom, type ConfigData, type Overrides } from './config';
import { EnvSecrets, setupActions } from './env-secrets';
import { NodeFiles } from './node-history-files';
import { StdioMcpTransport } from './node-mcp-transport';
import { historyDir } from './paths';
import { CurrentWorkspaceFileSystem, CurrentWorkspaceTerminal, commandsSupported, createWorkspaceTools } from './workspace-tools';

export interface NodeControllerInput {
	/** Where the controller sends what it shows: a terminal renderer, a server's event stream. */
	panel: PanelPort;
	env: Environment;
	/** The real path of the folder the session works in. */
	cwd: string;
	configFile: string;
	config: ConfigData;
	overrides?: Overrides;
	/** Whether the folder is trusted: auto-approve, MCP servers and saved history apply only when it is. */
	trusted: boolean;
	/** How a missing setting is reported (the terminal prints a line; a server logs it). */
	say: (line: string) => void;
	/** Replaceable in tests (a fake provider, a fetch). */
	controllerOverrides?: Partial<ControllerDeps>;
}

export interface NodeController {
	controller: ChatController;
	/** Stops a running reply, saves the conversation, stops every MCP server. Safe to call twice. */
	close(): Promise<void>;
}

/**
 * The controller as a host that runs on Node without an editor builds it: settings from the user's file, keys
 * from the environment, no open editors (every file is read from and written to the disk), checkpoints for undo,
 * conversations saved owner-only under the state directory, and MCP servers over stdio. The panel is the only
 * thing that differs between hosts.
 */
export function createNodeController(input: NodeControllerInput): NodeController {
	const { env, cwd, config, trusted } = input;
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
	let history: ControllerDeps['history'];
	if (trusted && historyEnabled(config)) {
		const dir = historyDir(env, cwd);
		fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
		history = { store: new ConversationStore(new NodeFiles(dir)), enabled: () => historyEnabled(config), trusted: () => trusted };
	}
	const controller = new ChatController({
		panel: input.panel,
		keys: new KeyStore(new EnvSecrets(env, config)),
		settings: settingsFrom(config, input.overrides),
		editor: { current: () => undefined },
		setup: setupActions(config, input.configFile, input.say),
		providerDeps: { env },
		tools: createWorkspaceTools(files),
		changeTools: [...createEditTools(checkpoints.wrap(files)), ...(commandsSupported() ? [createCommandTool(new CurrentWorkspaceTerminal(() => cwd, env))] : [])],
		checkpoints: { store: checkpoints, files },
		mentions: { files: new FileSystemLister(files), fs: files },
		skills: { fs: files, trusted: () => trusted },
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
		close: () => {
			closing ??= (async () => {
				await controller.handle({ type: 'stop' });
				await controller.handle({ type: 'new_chat' });
				await mcp.dispose();
				controller.dispose();
			})().catch((error) => {
				input.say(`Could not close cleanly: ${error instanceof Error ? error.message : String(error)}`);
			});
			return closing;
		},
	};
}
