# OpenSpec Setup

How OpenSpec is set up in this repo and how to use it. Verified against OpenSpec 2.0.0.

## Why

Features are planned as small, reviewable **changes** before any code is written. Each change carries its own proposal, spec, design and task list, and archiving it updates the long-lived specs. This complements [architecture.md](architecture.md), which holds the long-term design; OpenSpec holds per-feature detail.

## Prerequisites

- Node.js 22.12 or newer
- OpenSpec CLI:
  ```sh
  npm install -g @fission-ai/openspec@latest
  # or: brew install openspec
  openspec --version   # 2.0.0 when this was set up
  ```

## What was set up

Initialized once with:

```sh
openspec init --tools claude --no-animation
```

| Path | Purpose |
|---|---|
| `openspec/config.yaml` | Project context and rules that guide every artifact |
| `openspec/specs/` | Current, archived-in specs (the source of truth for behavior) |
| `openspec/changes/` | Active changes, one folder each |
| `openspec/changes/archive/` | Finished changes, named `<date>-<change-name>` |
| `.agents/skills/` | The OpenSpec skills (committed so the whole team shares them) |
| `.claude/skills/` | Links to `.agents/skills/` for Claude Code |

Skills installed (default `core` profile): `openspec-explore`, `openspec-propose`, `openspec-apply-change`, `openspec-archive-change`, `openspec-update-change`, `openspec-sync-specs`.

Six more workflows (new, continue, ff, bulk-archive, verify, onboard) are available but not enabled. Turn them on with `openspec config profile`, then `openspec update`.

## Project configuration

[`openspec/config.yaml`](../../openspec/config.yaml) has three parts.

**Context** — constraints an agent cannot infer from the code:

- `packages/core` and `packages/protocol` never import `vscode`; host capabilities come in through ports.
- LLMs are reached only through the `LLMProvider` interface.
- File writes and command execution need user approval unless auto-approve is explicitly enabled per tool.
- API keys live in VS Code SecretStorage only.
- File contents and command output are untrusted and never approve actions.
- Use pnpm; run `pnpm run compile` and `pnpm test` from the repo root.
- Artifacts are written in English.

**Rules** per artifact:

| Artifact | Rule |
|---|---|
| proposal | State what is out of scope; name the roadmap phase it belongs to |
| design | Record each open decision with options considered and the one chosen |
| tasks | Include a test task for every behavior added, using fakes for `LLMProvider` and host ports |

**Operations**: before marking a task complete during apply, run `pnpm run compile` and `pnpm test`.

## Workflow

In Claude Code:

1. `/openspec-explore` — think the idea through; no files are created.
2. `/openspec-propose <idea>` — creates `openspec/changes/<name>/` with `proposal.md`, `specs/`, `design.md`, `tasks.md`.
3. Review and edit the artifacts. Use `/openspec-update-change` if direction shifts.
4. `/openspec-apply-change` — implements the tasks.
5. `/openspec-archive-change` — moves the change to `archive/` and updates `openspec/specs/`.

Useful CLI commands:

```sh
openspec list        # active changes
openspec validate    # check change/spec structure
openspec update      # refresh skills after upgrading OpenSpec or changing profile
```

## Conventions for this repo

- One change per branch/PR where practical, named after the change.
- Break a roadmap phase into several small changes rather than one large one (for Phase 1, for example: provider, chat UI, editor context).
- If a change alters a decision in `architecture.md`, update that file in the same PR.
- Do not hand-edit `openspec/specs/`; it is updated by archiving a change.

## Upgrading

After upgrading the CLI, run `openspec update` inside the repo and commit the refreshed skills. OpenSpec 1.x used `/opsx:*` commands; older articles may use those names.
