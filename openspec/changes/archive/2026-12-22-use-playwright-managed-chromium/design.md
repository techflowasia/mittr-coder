# Design

## Context

`packages/cli/src/test/browser.e2e.test.ts` shares one browser per suite and isolates cases with fresh contexts. `browser-rig.ts` selects installed Chrome. The [Linux ARM64 experiment](https://github.com/techflowasia/mittr-coder/pull/191#issuecomment-7735095848) changed the launch channel in memory. On `4ecd67e`, both suites passed once each on Node 22, 24 and 26 (23 cases per run). These were Docker runs on one Mac, not independent machines or full CI runs.

The ARM64 runs used Playwright Core 1.64.1 with Node 22.24.0, 24.24.0 and 26.13.0. The linked report covers Node 26; the two follow-up runs used the same image. The Linux browser reported 156.0.8078.80, while the macOS probe reported 156.0.8078.4. Compare the managed revision for each platform rather than requiring identical version strings.

## Goals / Non-Goals

Make the browser version reproducible for each platform and make early shutdown observable. Keep the real server, fake provider, isolated profiles and assertions. Do not change production dependencies, system browser settings or the supported Node range.

## Decisions

1. **Browser:** choose `channel: 'chromium'` with `headless: true` in the shared launcher. This matches the tested full browser. Omitting the channel may select the headless shell; using `chrome` or a fallback reintroduces host version drift.
2. **Provisioning:** use the workspace pin (`playwright-core` 1.64.1 today). After `pnpm install --frozen-lockfile`, run `pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium` explicitly. Repeat after revision changes. On Linux document `--with-deps` for authorized system setup. Avoid postinstall downloads and a second Playwright dependency. An offline machine needs a pre-provisioned matching cache.
3. **Lifecycle:** keep suite ownership rather than relaunching per case. Distinguish missing binary, launch error, unexpected disconnect and intentional teardown. Track expected closure before teardown and surface earlier disconnects even if no more pages open. Preserve the original failure; report phase, platform and version without tokens or page contents. Use `DEBUG=pw:browser` locally for exit evidence; do not publish raw logs.

4. **Skip policy:** `browserPolicy` currently depends on the caller setting `CI`. Reject `MITTR_SKIP_BROWSER=1` at the root `ci:local` entry point before running the checks, rather than changing `CI` for every subprocess. Retain the existing guard in the suite for direct runs under CI. A direct developer test outside CI can still opt out with a visible notice.

## Risks / Trade-offs

Downloading a full browser costs disk and network access. An outdated cache must produce setup guidance. A clean test summary can hide a nonzero browser exit. Block rollout on incomplete evidence or abnormal shutdown; retain the current default until the implementation passes. If a regression appears after rollout, revert the launcher and setup instructions together.

## Verification before merging the implementation

| Native environment | Node | Outstanding evidence |
| --- | --- | --- |
| macOS ARM64 | 22 and 24 | Run actual suites. Recheck the [Node 24 blank-page probe exit 2](https://github.com/techflowasia/mittr-coder/pull/191#issuecomment-7731549329); record display state. A passing Node 22 probe alone is insufficient. |
| Linux x86_64 on a second host | 22 and 24 | Confirm native architecture, clean installation, shared libraries and sandbox compatibility. ARM64 Docker and emulation cannot satisfy this check. |

For each of the four combinations, use the same candidate commit, install from a clean cache, then reuse it. Run a 60-second loop creating a fresh context and blank page and closing the context. Run both suites three consecutive times using `pnpm --filter @mittr/cli exec mocha --ui tdd --forbid-pending dist/test/browser.e2e.test.js` after building. Require every current case (baseline 23) to pass each time, zero skips, no unexpected disconnects, and every browser to exit 0 without a signal, including the probe. Record all attempts, including failures; investigate before repeating. These are rollout checks, not extra repetitions on every developer run.

### Collecting evidence

Use a new temporary `PLAYWRIGHT_BROWSERS_PATH` per combination, exported for installation, the probe and all runs. Verify that the matching browser is absent before installation. Reuse that path for offline checks with loopback available. Leave the developer's normal cache untouched.

For each run, enable `DEBUG=pw:browser` and match each launched browser PID to its process exit in the same log (one browser for the probe, two per E2E run). Check the executable under the isolated cache, exit code and signal separately from the Mocha summary. A disconnect event alone cannot prove a clean exit. A nonzero browser exit or signal fails rollout even after a successful test command. Missing launch or exit evidence leaves that combination unverified. Both outcomes block the switch. Publish only a sanitized summary.

Record commit, dirty state, OS/architecture, Node, Playwright and browser versions, executable revision, timing, counts and exits in the implementation PR. Run local CI on the candidate with the browser enabled; use Xvfb for extension tests on headless Linux. Missing hardware means unverified, not passed.
