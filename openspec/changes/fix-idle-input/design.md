## Context

See proposal.md - Why. Facts checked when this was written (in `packages/host/src/controller.ts`): `send` sets `starting` and clears it only when `sendMessage` returns; `sendMessage` sets `running` after resolving the provider and the mentions, and at its end sets `running = false`, pushes the idle state, waits for the conversation to be saved, resolves the turn's promise, and returns. `send`, `setMode` and `undoChanges` all return silently when `running` or `starting` is set. `starting` therefore stays true through the whole reply and then through the save, which is the gap. `New chat` and opening a conversation wait on the turn's promise, not on `starting`. A saved conversation is built from a snapshot taken synchronously before the write, and the file adapter writes a temporary file and renames it, so two overlapping saves to one id leave whichever rename lands last.

## Goals / Non-Goals

**Goals**
- The idle state means the controller accepts input, exactly.
- No older conversation text can overwrite newer text.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. Hand the guard from `starting` to `running`
`starting` exists to cover the asynchronous part before `running` is set; after that `running` is the guard. The flag is cleared at the point `running` becomes true, and `send` clears it in its `finally` only if no newer `send` has begun since (a generation number), so a late `finally` can never clear a newer call's guard. Alternatives: push the idle state only after the save (B in the exploration: the gap shrinks to a few microtask turns but does not close, and the UI shows idle later); queue a message that arrives in the gap (C: adds queueing, and a queued approval or mode change could act on stale state). Chosen: hand the guard over, which closes the gap exactly.

### D2. Saves are serialized
The controller keeps the promise of the last requested save and chains the next one after it, so writes happen in request order. Without it, a new reply's save could finish before the older reply's slower save and the older text would win the final rename. Each save still takes its snapshot when it is requested, not when it runs, so the order of snapshots is the order of requests. A failing save does not stop later ones. Alternative: a lock inside the file adapter (the other hosts' stores would each need it). Chosen: in the controller, once.

### D3. What a new reply may do while the old save is in flight
Nothing else changes. The old turn's remaining steps (waiting for its save, resolving its promise, clearing state if the panel was disposed) are unchanged; `New chat` still waits for the newest turn's promise. A turn that begins replaces the stored promise, and the old turn resolves its own.

## Risks / Trade-offs

- [A new turn overlaps the old turn's end] -> the old turn's tail only saves and resolves its promise; both act on snapshots or their own promise; tests cover a send, a mode change and an undo during a slow save.
- [Serializing could delay a save behind a hung write] -> a hung write already hangs its own turn's end today; not new.
- [The disposed-panel path clears history after the save] -> covered by the existing dispose tests, which must pass unchanged.

## Open Questions

- None.
