# Proposal

## Why

The next Phase 5 change is a local server that runs the same assistant behind HTTP and serves a web UI. It needs exactly the controller the command line builds: the same user-level configuration file, API keys from the environment, the trusted-folders list, the checkpoint store, saved conversations in the state directory, and MCP servers over stdio. That code is in `packages/cli` (`paths`, `files`, `config`, `env-secrets`, `trust`, and most of `session`), which a server must not depend on or copy. The part that is specific to the terminal is small: the renderer, the prompts, and the commands. This change moves the shared part into the host package's Node layer so both hosts use one implementation. It adds no behavior.

## What Changes

- The files `paths`, `files`, `config`, `env-secrets` and `trust` move from `packages/cli` to `packages/host/src/node` (with `git mv`, so history follows), with their tests. Their code is not edited, except that `paths.ts` stops declaring its own `Environment` type and uses the host's.
- A new function in the host's Node layer, `createNodeController`, builds the controller from the configuration: the ports, tools, checkpoints, history, auto-approve, MCP host and prompt, for any panel. It takes the panel (anything that implements `PanelPort`), the environment, the folder, the configuration and whether the folder is trusted, and returns the controller and a `close` that stops a running reply, saves the conversation and stops MCP servers. This is the body of the CLI's `createSession` without the renderer.
- The words for a missing setting (`describeSetup`) move with it, as `describeSetupIssue`, so every host explains it the same way.
- `packages/cli` keeps only what is terminal specific: the renderer, the prompts and commands, the line reader, the sanitizer, the arguments, and `run`. Its `createSession` becomes a thin wrapper: it creates the renderer, calls `createNodeController` with it, and connects the prompts.
- No behavior changes. The built `mittr` command behaves as before.

## Capabilities

### New Capabilities
None. This is a refactor; it declares `skip_specs` and changes no requirement.

### Modified Capabilities
None.

## Impact

- Changed: `packages/host` (new files in `src/node`, exports in the index, tests moved in), `packages/cli` (imports from `@mittr/host`, smaller `session.ts`).
- Docs: `docs/architecture.md` (the Node layer now holds the shared configuration, trust and controller builder; the CLI section points at it).
- No change to `packages/core`, `packages/protocol`, `apps/extension`, `apps/webview-ui`, settings, messages, or what users see.

## Out of scope

- The server and the web UI (the next changes).
- Changing what the configuration file holds, how trust works, or how the controller is wired.
- Renaming `setupActions`, `ChatController` or any other name.
- Making the extension use the configuration file or `createNodeController` (it keeps its VS Code adapters).
