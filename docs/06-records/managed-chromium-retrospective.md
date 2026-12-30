# Retrospective acceptance: Playwright-managed Chromium, tasks 3.2 and 3.3

**Accepted retrospectively · 2026-12-22 · baseline `5f4c9e1`**

[PR #193](https://github.com/techflowasia/mittr-coder/pull/193) switched the default before the required native matrix was complete. The maintainer accepted the later evidence for [tasks 3.2 and 3.3](https://github.com/techflowasia/mittr-coder/blob/5f4c9e1953027edd621e3bd64bed77d1da223a4e/openspec/changes/use-playwright-managed-chromium/tasks.md#L15-L21) with the exceptions below to the [verification rules](https://github.com/techflowasia/mittr-coder/blob/5f4c9e1953027edd621e3bd64bed77d1da223a4e/openspec/changes/use-playwright-managed-chromium/design.md#L26-L40).

## Evidence on `1bc72aa`

The following results come from clean source exports, Playwright Core 1.64.1 and Chromium revision 1248. The linked reports include the executable, display state, timings, PID pairs, failures and retries. The later macOS report fills the gap noted in the original Linux report.

| Native host and report | Node | 60 s probe cycles | Consecutive E2E runs | Browser-enabled `ci:local` / CLI smoke |
| --- | --- | ---: | --- | --- |
| [Linux x86_64, Xvfb](linux-x86-64-native-managed-chromium.md) | 22.24.0 | 410 | 3 × 23/23 | exit 0, 178 s / pass |
| [Linux x86_64, Xvfb](linux-x86-64-native-managed-chromium.md) | 24.24.0 | 405 | 3 × 23/23 | exit 0, 166 s / pass |
| [macOS ARM64](macos-arm64-managed-chromium-1bc72aa.md) | 22.23.1 | 237 | 3 × 23/23 | exit 0, 155 s / pass |
| [macOS ARM64](macos-arm64-managed-chromium-1bc72aa.md) | 24.21.0 | 258 | 3 × 23/23 | exit 0, 141 s / pass |

Each combination started with a separate empty browser cache. Linux reported no missing shared libraries. The reports matched all 28 probe and E2E launches to exits (code 0, no signal). No browser tests were skipped and no unexpected disconnects were reported in these runs. Each CI run had 22 host and 3 CLI pending tests, all outside browser coverage.

## Exceptions as submitted for review

### Task 3.2 — native Linux

- **A. Offline evidence on a different commit.** The [Linux follow-up](linux-x86-64-offline-and-sandbox-8a1d1bb.md) on `8a1d1bb` reused its own isolated caches with only loopback available. Both Node versions passed the probe and one offline E2E run each. The three consecutive runs per version were online. `git diff --name-only 1bc72aa 8a1d1bb` lists only the two matrix reports. Accept this as supplemental evidence or request a same-commit offline check. The follow-up did not run CI.
- **B. Sandbox limit.** On the Ubuntu 24.04.5 LTS follow-up host, forcing the sandbox on failed under default AppArmor on both Node versions. Detailed diagnosis was on Node 24 only. Accept coverage of the [documented default](../03-contributing/checks.md) with this limitation, or specify a sandbox-enabled environment to verify. No claim of sandbox-enabled support is made.

### Task 3.3 — CI and rollout

- **C. Timing and candidate.** PR #193 records macOS on `9400146`. The complete matrix used `1bc72aa` after merge. It cannot establish pre-merge compliance or certify `9400146` on Linux. Decide whether to accept the later matrix retrospectively. Record the summary, evidence links and decision on #193 before closing this task.
- **D. macOS offline coverage.** The macOS matrix did not repeat the offline check. Accept that gap explicitly or request a cache-reuse check with loopback on macOS ARM64 for Node 22 and 24.
- **E. Failed attempts.** On a CPU-limited Linux host, extension tests timed out on both Node versions. The cause remains unresolved. The compute host passed under Xvfb. Decide whether to track the timeouts separately or require investigation before closure.
- **F. Version discrepancy.** Both platforms reported Chromium `156.0.8078.4`; the earlier ARM64 Linux design example says `156.0.8078.80`. The revision matches (1248). Decide whether to accept the pinned revision and recorded versions or request further verification.

## Maintainer decision

[Decision and evidence on PR #193](https://github.com/techflowasia/mittr-coder/pull/193#issuecomment-7941397214). Acceptance covers the default configuration and does not establish pre-merge compliance.

| Task | Decision | Reviewer / date | Accepted exceptions and rationale | Required follow-up / decision link |
| --- | --- | --- | --- | --- |
| 3.2 | Accepted | Maintainer / 2026-12-22 | A–B: Only reports changed before the offline check. The documented sandbox limit concerns a non-default launch. | None |
| 3.3 | Accepted | Maintainer / 2026-12-22 | C–F: The later four-way matrix passed with the pinned revision. The macOS offline gap is accepted and the CPU-limited timeouts are tracked separately. | [Issue #227](https://github.com/techflowasia/mittr-coder/issues/227) |
