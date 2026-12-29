# Tasks

## 1. Request diagnostics

- [x] 1.1 Emit a fixed request-start message at dispatch; controller tests verify one log per actual request, no log when suppressed, and no conversation data.
- [x] 1.2 Connect the editor log port to Mittr Code Output after auditing other log messages; verify adapter filtering with extension tests. Only fixed suggestion messages are forwarded; the real channel's backing log is tested, but its UI display was not manually verified.

## 2. Integration verification

- [x] 2.1 Run host and extension tests, root compile and tests, and strict OpenSpec validation; record results and any manual verification limits. `pnpm run compile` and `pnpm test` passed; host 938 passing (22 pending), extension 107 passing, CLI 216 passing (3 pending); strict change validation passed. Extension test used an installed VS Code after version lookup timed out. The Output UI was not manually inspected; lint reported warnings in pre-existing untracked JavaScript. A later extension test run passed 108 tests: a real ChatViewProvider controller, with a scripted provider and enabled preference, wrote through production logging to the VS Code Mittr Code channel's backing file without the test's private markers. VS Code version lookup timed out and the installed 1.151.1 was used. The previous test disposed a newly created channel immediately; the DisposableStore stack pointed to asynchronous VS Code channel initialization. The production-channel test leaves its channel alive, and those errors did not recur, consistent with that lifecycle race. The test host also logged unrelated AgentHost MCP policy errors.

- [x] 2.2 Manually verify the Mittr Code Output UI: verified by the repository owner on 2026-12-29 (22:55 +07) via verbal confirmation in the MittrCraft session, following the detailed procedure in #245: Suggested next prompts enabled, test message sent, reply completed, the timestamped `Suggested next prompts request started.` line observed in the Mittr Code Output channel with no conversation text, model name, API key, or credential. The owner reported PASS. No screenshot or copied log line was attached; the result rests on the owner's confirmation, recorded in #245. The owner authorized recording it this way without written evidence.
