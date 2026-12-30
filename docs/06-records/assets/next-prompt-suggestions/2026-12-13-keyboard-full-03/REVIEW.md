# Full-output AX capture rerun

Executed against real VS Code, isolated Extension Development Host PID 54491,
window 23469, using the same loopback fixture and Default High Contrast.
See README.md for metadata/commands and linkage-audit.json for per-capture counts.

## Diagnosis

The installed Cua Driver 0.71.1 macOS implementation sets
`let elements_complete = false;` unconditionally:
https://github.com/trycua/cua/blob/cua-driver-rs-v0.71.1/libs/cua-driver/rust/crates/platform-macos/src/tools/get_window_state.rs

Upstream https://github.com/trycua/cua/pull/8671 is an open fix, not an installed
capability. No driver update or replacement was performed.

The retained ax-probe files compare bounded output, full output, platform
defaults and wider bounds (10,000 requested elements, depth 200, 30 seconds).
None returned `elements_complete: true`. Full output walks menus omitted by
ordinary output: the pre-setup probe increased addressable rows from 158 to
662. Increasing budgets did not resolve the constant completeness verdict.

## Rerun

Recorder now requests `full_output: true`, retains 2,000-node/depth-50/10-second
bounds and saves walk diagnostics alongside the unchanged driver verdict.

Six actions: Shift+Tab three times, Tab, Return, then typing ` edited`.
Checkpoint 0000 is initial; actions reference 0001/0002 through 0011/0012.
All thirteen AX files, raw captures and screenshots exist and are indexed;
all six action responses exist, with continuous log sequences and successful
delivery. Thai suggestion text is preserved. No file references are missing.

Each snapshot reports `truncated: false`, `nodes_pending: 0` and
`elements_complete: false`; walks visited 857–862 nodes in 127–167 ms and
returned 665–669 addressable elements. Exhausted traversal counters are not
proof that AX child reads or the projected element domain are complete.

The Message value in checkpoint 0010 is
`Review the change for accessibility`, and in 0012 it is
`Review the change for accessibility edited`. The provider log retains only
one setup main request and one suggestion request. All original normalized
results remain inconclusive, with unknown focus and pending-review outcomes;
observations here are post-capture review, not edited log entries.

## Remaining blocker

This installed driver cannot produce the requested true completeness verdict.
A driver with a verified native completeness implementation is needed before
repeating the run for that acceptance criterion. Do not manufacture the field
from `truncated: false`, node counts or successful input delivery.

This six-action rerun does not establish the remaining planned interaction,
theme or VoiceOver checks. Earlier evidence is preserved unchanged.
