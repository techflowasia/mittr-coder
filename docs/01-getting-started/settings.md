# Settings

Extension settings are in VS Code's Settings (search for `mittrCoder`). Settings marked "user settings only" are read only from your user settings, never from a workspace.

| Setting | Default | Purpose |
|---|---|---|
| `mittrCoder.provider` | `mittr` | `anthropic`, `openai-compatible` or `mittr` (sign in with your Mittr account) |
| `mittrCoder.mittr.environment` | `prod` | Which Mittr server to sign in to: `prod`, `dev` or `local` (user settings only; see [sign-in](sign-in.md)) |
| `mittrCoder.model` | `claude-sonnet-5-5` | Model name sent to the provider |
| `mittrCoder.anthropic.baseUrl` | empty | Override the Anthropic API address (HTTPS, or HTTP for localhost) |
| `mittrCoder.openaiCompatible.baseUrl` | empty | Address of an OpenAI-compatible server, including `/v1` |
| `mittrCoder.mcp.servers` | `{}` | MCP servers to start as local programs (user settings only; see [features](../02-using/features.md)) |
| `mittrCoder.contextWindow` | `100000` | The context window of your model, in tokens (a whole number of at least 4000); the conversation is condensed when it passes 75% of it |
| `mittrCoder.maxSteps` | `25` | Most requests the assistant may make for one message while it uses tools (a whole number of at least 1) |
| `mittrCoder.history.enabled` | `true` | Save conversations per workspace (see [history and privacy](../02-using/history-and-privacy.md)) |
| `mittrCoder.suggestions.enabled` | `false` | Show up to three suggested next prompts after an eligible reply (user settings only). Each suggestion costs one extra request to your provider |
| `mittrCoder.autoApprove.editFile` | `false` | Approve edits to existing files in advance (user settings only) |
| `mittrCoder.autoApprove.createFile` | `false` | Approve new files in advance (user settings only) |
| `mittrCoder.autoApprove.commands` | `[]` | Exact commands that run without a question (user settings only) |

Before you turn on auto-approve, read [safety and approvals](../02-using/safety-and-approvals.md).

## CLI settings

The terminal command reads `~/.config/mittr/config.json` (or `$XDG_CONFIG_HOME/mittr/config.json` if that is set). It is read only; the CLI never writes it. Keys: `provider`, `model`, `anthropic.baseUrl`, `openaiCompatible.baseUrl`, `openaiCompatible.apiKeyEnv`, `maxSteps`, `contextWindow`, `history.enabled`, `autoApprove.*` and `mcp.servers`. See [using the CLI](../02-using/cli.md).

Keys come from the environment, not from this file: `ANTHROPIC_API_KEY`, and `OPENAI_API_KEY` (or the variable named by `openaiCompatible.apiKeyEnv`). `ANTHROPIC_BASE_URL` is also read when `anthropic.baseUrl` is not set.
