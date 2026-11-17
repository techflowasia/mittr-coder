## Context

See proposal.md - Why. Facts checked when this was written (in `packages/host/src/controller.ts`): `send` sets `starting` and clears it only when `sendMessage` returns; `sendMessage` sets `running` after resolving the provider and the mentions, and at its end sets `running = false`, pushes the idle state, waits for the conversation to be saved, resolves the turn's promise, and returns. `send`, `setMode` and `undoChanges` all return silently when `running` or `starting` is set. `starting` therefore stays true through the whole reply and then through the save, which is the gap. `New chat` and opening a conversation wait on the turn's promise, not on `starting`. A saved conversation is built from a snapshot taken synchronously before the write, and the file adapter writes a temporary file and renames it (the store queues its saves, which is why overlapping saves stay in order, see D2).

## Goals / Non-Goals

**Goals**
- The idle state means the controller accepts input, exactly.
- No older conversation text can overwrite newer text (already true, now tested).

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. Hand the guard from `starting` to `running`
`starting` exists to cover the asynchronous part before `running` is set; after that `running` is the guard. The flag is cleared at the point `running` becomes true, and `send` clears it in its `finally` only if no newer `send` has begun since (a generation number), so a late `finally` can never clear a newer call's guard. Alternatives: push the idle state only after the save (B in the exploration: the gap shrinks to a few microtask turns but does not close, and the UI shows idle later); queue a message that arrives in the gap (C: adds queueing, and a queued approval or mode change could act on stale state). Chosen: hand the guard over, which closes the gap exactly.

### D2. Saves are already serialized (no code change)
Found while applying: `ConversationStore.save` runs every save through its own queue (`serial`), and the controller calls it synchronously when a save is requested, so writes happen in request order and each takes its snapshot (a copy) at request time. The first plan, a second queue in the controller, would have duplicated that and was dropped (a mutation check showed the order test passes without it). What this change adds is tests that pin the behavior down, since D1 makes overlapping saves possible for the first time. Alternative: a lock in each file adapter (not needed).

### D3. What a new reply may do while the old save is in flight
Nothing else changes. The old turn's remaining steps (waiting for its save, resolving its promise, clearing state if the panel was disposed) are unchanged; `New chat` still waits for the newest turn's promise. A turn that begins replaces the stored promise, and the old turn resolves its own.

## Risks / Trade-offs

- [A new turn overlaps the old turn's end] -> the old turn's tail only saves and resolves its promise; both act on snapshots or their own promise; tests cover a send, a mode change and an undo during a slow save.
- [Serializing could delay a save behind a hung write] -> a hung write already hangs its own turn's end today; not new.
- [The disposed-panel path clears history after the save] -> covered by the existing dispose tests, which must pass unchanged.

## Open Questions

- None.
