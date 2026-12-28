# Design

## Context

The controller already accepts an optional log port and logs suggestion failures. The editor controller currently does not supply that port; the existing Mittr Code Output channel is used for authentication diagnostics. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:** Provide a reliable, privacy-safe indication of a request start in the editor and keep host layering intact.

**Non-Goals:** Record prompts, replies, model identifiers, request results, or change request eligibility.

## Decisions

- Log a constant message at the suggestion dispatch boundary after eligibility gates. Logging earlier could falsely indicate a request; logging request details would risk exposing private data.
- Wire the editor controller's existing log port to the existing Mittr Code output writer. Reusing it avoids a second channel; other controller diagnostics will also reach that channel and must be reviewed for sensitive data before wiring.
- Exercise actual provider request counts alongside captured log messages; use the extension's existing test infrastructure to verify the adapter wiring where feasible.

## Risks / Trade-offs

- [Other controller messages become visible in the channel] → Audit existing calls for secrets and redact or isolate the adapter if needed.
- [Logging indicates an attempted dispatch, not provider success] → Describe the diagnostic as a request start, not completion.

## Migration Plan

No data migration. Roll back the controller diagnostic and editor adapter wiring together if needed.
