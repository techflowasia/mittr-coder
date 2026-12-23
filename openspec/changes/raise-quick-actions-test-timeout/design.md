# Design

## Context

See proposal.md. The measured worst cases at 0.5 CPU were 4.4 s for a body and 4.7 s for teardown, both waiting on the editor. Three other extension suites already set `this.timeout(15_000)`.

## Goals / Non-Goals

**Goals:** the suite passes at 0.5 CPU with its coverage unchanged.

**Non-Goals:** fixing the cause of slow editor operations in VS Code, changing product code, or removing the opt-in timing diagnostics.

## Decisions

- Set `this.timeout(15_000)` on the suite, as its siblings do. Alternatives: 10,000 ms leaves about 2x margin over the worst measured 4.7 s on a quota that may be tighter elsewhere; mocking the editor would stop testing the real editor path; skipping on Linux would lose coverage.
- Keep the diagnostics. They stay opt-in and give the evidence if a deadline is exceeded again.
- Verify on one native Linux x86_64 VM under the same method as the earlier report: `cpu.max` of `50000 100000`, fresh profiles, Xvfb, five runs, with the quota checked and the VM deleted afterwards.

## Risks / Trade-offs

- A slower host than the one measured could still exceed 15 s → the diagnostics show which phase, and the value can be raised with evidence.
- A real hang is reported 13 s later → acceptable for an editor test.
- The result shows the suite passes at 0.5 CPU on one host; it does not explain the original burstable host.
