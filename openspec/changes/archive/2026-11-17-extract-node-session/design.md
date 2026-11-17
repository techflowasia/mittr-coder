# Design

## Context

`packages/cli/src` holds, besides the terminal code, six files a server also needs: `paths.ts` (where the configuration, state and history directories are), `files.ts` (read a file only if the user owns it and no one else can write it), `config.ts` (read the configuration file; shims so the extension's validators apply), `env-secrets.ts` (keys from the environment; messages for a missing setting), `trust.ts` (the trusted-folders list and the decision), and `session.ts` (build the controller and its lifecycle). Only `session.ts` mixes in terminal code: it creates the `Renderer` and connects the `Repl`. The host package's Node layer (`src/node`) already holds the other Node adapters.

## Decisions

### D1. Where it goes
- The five plain files move to `packages/host/src/node`: the Node layer is where code that reads the file system and the environment belongs, and the layering test already allows Node there. A separate package would add build and version cost for two consumers.

### D2. A controller builder that knows no terminal
- `createNodeController(input)` takes `{ panel, env, cwd, configFile, config, overrides, trusted, say, controllerOverrides }` and returns `{ controller, close }`. `panel` is any `PanelPort`; `say(line)` is how setup actions report (the terminal prints a line; a server will log or send a notice). Everything else is the CLI's `createSession` body unchanged: the workspace file system with no open buffers, checkpoints, the tools (without diagnostics), history under the state directory owner-only when the folder is trusted and saving is on, auto-approve from the file only when trusted, the MCP host, `systemPromptFor`, and the environment for provider settings.
- `close` is unchanged: stop a running reply, save the conversation (a new chat), stop MCP servers, dispose the controller; safe to call twice.

### D3. The CLI keeps its seam
- The CLI's `createSession` still returns `{ controller, renderer, attach, close }`. It builds the renderer, with `onPending` pointing at a holder the prompts fill in and `describeSetup` from the host, then calls `createNodeController({ panel: renderer, say: renderer.info, ... })`. Nothing the CLI's tests or `run.ts` rely on changes.

### D4. Names and code stay
- `git mv`, then only import paths change. `paths.ts` drops its own `Environment` and imports the host's (identical type). `describeSetup`, today a closure inside `createSession`, becomes the exported function `describeSetupIssue(issue, config, configFile)` with the same text. No other names change; in particular the host's `setupActions` (messages for a missing setting) keeps its name even though the extension has an unrelated `setupActions` of its own, because the two are never imported into one file.

### D5. Tests move with the code
- `config.test.ts` (paths, configuration, environment keys) and `trust.test.ts` move to the host package. They need no VS Code and no terminal. A small new test covers `createNodeController` with a fake provider: the ports are wired as before, history is saved only in a trusted folder, auto-approve applies only in a trusted folder, an untrusted folder offers no MCP tools, and `close` is safe twice. The CLI's end-to-end tests are the check that nothing changed for users.
- Nothing may be lost: the test titles before are compared with the union of the host and CLI titles after.

### D6. Exports
- The host index exports the moved modules and `createNodeController`, so the server imports from `@mittr/host` only.

## Risks

- A missed difference between the old `createSession` and the new builder: caught by the CLI's end-to-end suite (a real process against a fake provider) and by the title comparison.
- Name collisions in the host index (for example `Environment`): caught by the compiler.
- A cycle between the host and the CLI: the host must not import the CLI; the compiler and the package dependencies forbid it.
