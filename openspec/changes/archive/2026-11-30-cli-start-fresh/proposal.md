# Proposal

## Why

The latest-conversation restore added by `restore-latest-chat` is specified for the VS Code chat view only, but it was wired into the shared chat controller, so the `mittr` command and `mittr serve` also reopen the newest saved conversation at start. In a trusted folder with history on, each `mittr -p "..."` run sends the whole previous run to the model: scripted runs pile up context and cost, and a prompt can reach the model with content the user did not mean to send.

## What Changes

- Restoring the latest conversation becomes something a host asks for. The VS Code chat view asks for it, so its behavior is unchanged.
- The `mittr` command (one-shot and interactive) and `mittr serve` start with an empty conversation every run, as before `restore-latest-chat`. Saving is unchanged, and saved conversations can still be opened explicitly (`/history`, `/open`).
- Out of scope: restoring in the terminal as an option, and any change to the history storage format.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cli-host`: A run starts with an empty conversation even when saved history exists.

## Impact

- Affects chat controller initialization and the sign-in path, plus the VS Code chat view's history wiring.
- No new API, dependency, setting or persisted data format.
- Fixes a regression on `develop` before it is released (not in v0.10.2).
