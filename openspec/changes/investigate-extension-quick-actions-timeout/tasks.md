# Tasks

## 1. Instrumentation

- [x] 1.1 Add opt-in test-only timing for setup, activation, fixture preparation, body, editor open, direct action, registered command and teardown including editor close.
- [x] 1.2 Test cold and warm activation, nested timing, failure propagation, late and missing completions, redaction and disabled output with fake clocks and actions. Verify unchanged assertions and Mocha deadlines.

## 2. Controlled measurement

- [x] 2.1 On one native Linux x86_64 host verify Xvfb, pinned versions and effective cgroup quotas. Check that a deliberately mismatched quota invalidates a comparison. Measure observer overhead with diagnostics off and on.
- [x] 2.2 Run five alternating pairs per Node version (22 and 24) as specified in design.md. Capture every phase, exit, throttling delta and timeout, including missed cases.
- [x] 2.3 Publish sanitized per-attempt results and grouped summaries in docs/verification/ for #227. Check counts against logs and distinguish observed delays from unresolved causes.
- [x] 2.4 Run pnpm run compile, pnpm test and pnpm run ci:local with diagnostics off. Record commit, environment, outcomes and skipped checks.
