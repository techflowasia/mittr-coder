# Native macOS arm64 repeat on commit `1bc72aa` for `use-playwright-managed-chromium` (task 3.1)

**Status: recorded. This document does not tick any task.** It closes one gap listed in [the Linux x86_64 record](linux-x86-64-native-managed-chromium.md): the macOS and Linux combinations now ran on the same commit. The other gaps listed there are still open.

This is a sanitized summary. Raw logs contain local paths and are not published.

- Date: 2026-12-20 (about 16:46 to 17:00 UTC)
- Commit tested: `1bc72aa` (`develop`, merge of #216), the same commit as the Linux run. The sources were exported with `git archive` into a separate folder for each Node version, so the repository working tree was not used. Dirty: no.
- Run by: an assistant, on the maintainer's Mac, with a script written for this run. The maintainer asked for it.
- The earlier macOS result of task 3.1 (#193) was taken on `9400146`. This run repeats it on `1bc72aa`; it does not replace it.

## Environment

| Item | Value |
|---|---|
| Hardware | Apple M3, 8 cores, 24 GiB; native arm64 (not under Rosetta, `sysctl.proc_translated` = 0) |
| OS | macOS 27.2.1 (build 26B131), Darwin 27.2.0 |
| Displays | 2 online (2880 x 1864 built-in, 1920 x 1080 external); screen not locked; the run was wrapped in `caffeinate -di` |
| Node, npm | 22.23.1 (npm 10.9.8) and 24.21.0 (npm 11.19.0), from nvm |
| pnpm, OpenSpec | pnpm 12.21.0; OpenSpec 2.0.0 installed under the run's own folder and placed first on `PATH` |
| Playwright Core | 1.64.1 |
| Browser | Chromium revision 1248 (Google Chrome for Testing), reported version 156.0.8078.4; executable inside the isolated cache |
| Browser cache | a new `PLAYWRIGHT_BROWSERS_PATH` for each Node version, checked to be absent before installation; installation took 15 s (Node 22) and 16 s (Node 24). The normal cache in the user's home was not used |
| Run mode | headless Chromium launched from the test code; no Xvfb (not needed on macOS); `MITTR_SKIP_BROWSER` not set |

The Node patch versions differ from the Linux run (22.23.1 and 24.21.0 here, 22.24.0 and 24.24.0 there). The tasks do not require identical patch versions, but they are different builds.

## Results (identical outcome for both Node versions)

| Check | Node 22.23.1 | Node 24.21.0 |
|---|---|---|
| Probe, 60 s, fresh context and blank page each cycle | exit 0, 237 cycles, no early disconnect | exit 0, 258 cycles, no early disconnect |
| Probe browser (1 PID) | exit code 0, signal null | exit code 0, signal null |
| `browser.e2e.test.js`, 3 consecutive runs, `--forbid-pending` | 3 x exit 0, 23 passing, no pending or failing; 29, 22, 21 s | 3 x exit 0, 23 passing, no pending or failing; 23, 25, 21 s |
| Browsers per run (expected 2) | 2 launched, 2 exited, all exit code 0 and signal null | 2 launched, 2 exited, all exit code 0 and signal null |
| `pnpm run ci:local`, browsers enabled | exit 0, 155 s | exit 0, 141 s |
| CLI smoke | `smoke: all checks passed` | `smoke: all checks passed` |
| scripts (distribution) | 6 pass, 0 fail, 0 skipped | 6 pass, 0 fail, 0 skipped |
| protocol | 192 pass, 0 fail, 0 skipped | 192 pass, 0 fail, 0 skipped |
| core | 528 pass, 0 fail, 0 skipped | 528 pass, 0 fail, 0 skipped |
| webview-ui | 373 passed | 373 passed |
| host | 921 passing, 22 pending | 921 passing, 22 pending |
| server | 51 passing | 51 passing |
| extension (VS Code 1.151.1) | 100 passing (3 s), no timeouts | 100 passing (4 s), no timeouts |
| cli | 216 passing, 3 pending | 216 passing, 3 pending |
| OpenSpec | `validate --strict --all`: 33 passed, 0 failed | 33 passed, 0 failed |
| Browser launches during `ci:local` | 2 launched, 2 exited, 0 abnormal | 2 launched, 2 exited, 0 abnormal |
| "Managed Chromium missing", "Browser test failed", "Timeout of" lines | 0, 0, 0 | 0, 0, 0 |
| Lint | 0 errors; 2 `curly` warnings (`apps/webview-ui` 22:27, `packages/host` 170:31) | the same |

Launches were matched to exits from `DEBUG=pw:browser`, separately from the Mocha summary. PIDs, Node 22: probe 95761; runs 97049 and 97307, 97490 and 97688, 97852 and 98030. Node 24: probe 2180; runs 3622 and 3826, 4014 and 4206, 4389 and 4567. The pending host and CLI cases (22 and 3) are the same as on Linux and are not browser tests.

The probe completed fewer cycles on macOS (237 and 258) than on the Linux compute host (410 and 405). The two numbers come from different hardware and are not a comparison of the code.

### Browser stderr noise (observed, not investigated)

With `DEBUG=pw:browser` on, Chromium wrote error lines to its stderr on every run, for example `CVDisplayLinkCreateWithCGDisplay failed` and GPU shared-image messages. They appeared in the probe and in every e2e run on both Node versions, and every browser still exited with code 0 and no signal. I did not check whether the same lines appear on the earlier macOS run (`9400146`), and I did not investigate their cause. They are not counted as failures by the tasks' rules, which look at exit code and signal.

## Failed attempts (kept as the rules require)

Both were errors in the script I wrote for this run, found on the Node 22 combination before any result was collected. Neither says anything about the code under test. I stopped each run by hand, kept its logs, fixed the script and started again from a new output folder with a new browser cache.

| # | What happened | Cause | Fix |
|---|---|---|---|
| 1 | The run reported `openspec 1.16.1` although the repository needs 2.0.0. I stopped it after the build, before the probe | The script put the Node bin directory of nvm in front of the folder where it had installed OpenSpec 2.0.0, so nvm's older global OpenSpec was found first | Put the run's own install folder first on `PATH` and print the resolved `openspec` path in the summary |
| 2 | The summary line for the executable came out garbled, with a shell syntax error from a `case` statement inside `$(...)`. The probe had started; I stopped it by hand, so its browser has no exit line | macOS ships bash 3.2, which cannot parse that construct | Replaced it with `[[ ... ]]`, and made the run fail if the executable is outside the isolated cache |

The third start ran to the end and is the result above. A fixed probe script was already in use for the Linux run; the same `probe.cjs` was used here.

## What this changes

- All four combinations (macOS arm64 and Linux x86_64, each with Node 22 and 24) have now run the probe, three browser runs and `ci:local` with browsers enabled on **the same commit, `1bc72aa`**, with every browser exiting with code 0 and no signal. Item 4 of "Requirements not met" in the Linux record (one commit across four combinations) is met by this run and the Linux run together. The Linux record itself is not edited by this change.

## What is still open (unchanged by this run)

1. **Offline rerun with the same cache:** not run on Linux (Ubuntu 24.04 blocks `unshare -rn` for unprivileged users there). This run did not repeat it on macOS either.
2. **Sandbox compatibility on Linux:** the sandbox-on launch failed on both Linux hosts; the cause was not investigated. Not tested on macOS in this run.
3. **Chromium version string:** 156.0.8078.4 on both platforms, against 156.0.8078.80 in `design.md` for an earlier Linux ARM64 run. The revision (1248) matches.
4. **After the fact:** the default switch merged in #193 before this evidence existed.
5. **Extension timeout under CPU limit:** the cause of the `quick-actions.test.ts` timeouts seen on the CPU-limited Linux host is not established (see the Linux record). It did not appear in this run.
6. **Display state:** two displays online and screen unlocked are recorded; the Linux hosts were headless.

## What this allows

Together with the Linux record, the results show that the managed Chromium launches and shuts down cleanly on both platforms and both Node versions on one commit, and that `ci:local` with browsers enabled passes on each combination on a host that is not CPU-limited. Whether the open items above are accepted, and whether tasks 3.2 and 3.3 are ticked, is for the maintainers; ticking and archiving are separate steps after review.
