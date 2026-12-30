# Native Linux x86_64 evidence for `use-playwright-managed-chromium` (tasks 3.2 and 3.3)

**Status: recorded. Not every requirement is met. This document does not tick any task; ticking is a separate change after review.**

This is a sanitized summary. Raw logs contain host paths and addresses and are not published.

- Date: 2026-12-20
- Commit tested: `1bc72aa` (`develop`, merge of #216), the same commit for every Linux combination. The sources were exported with `git archive`, so the state of the clone does not matter. Dirty: no.
- Run by: an assistant, over SSH, with a script that refuses emulated or non-Linux-x86_64 hosts and root. The maintainer asked for it.
- The macOS results of task 3.1 were taken on the implementation commit `9400146` (see #193), not on `1bc72aa`. The tasks ask for one commit across all four combinations. This record does not satisfy that rule, and `1bc72aa` has no macOS run.

## Results at a glance

| Host | Node | Probe (60 s) | `browser.e2e` x3 | `ci:local` + smoke |
|---|---|---|---|---|
| Linux x86_64, 4 vCPU, compute (not CPU-limited) | 22.24.0 | pass | pass | pass |
| Linux x86_64, 4 vCPU, compute (not CPU-limited) | 24.24.0 | pass | pass | pass |
| Linux x86_64, 2 vCPU, burstable (CPU limited) | 22.24.0 | pass | pass | fail (extension tests timed out) |
| Linux x86_64, 2 vCPU, burstable (CPU limited) | 24.24.0 | pass | pass | fail (extension tests timed out) |

The two rows for the burstable host are an earlier attempt and are kept because failed attempts must be recorded. The compute host is the run that passed.

## Passing run: compute host

| Item | Value |
|---|---|
| Provider and size | Amazon Lightsail, compute bundle with 4 vCPU and 8 GB (`c_xlarge_1_0`) |
| Hardware | Intel Xeon Platinum 8124M @ 3.00 GHz, 4 cores, 7.5 GiB; `systemd-detect-virt` = `amazon` (a cloud VM on x86_64 hardware, not emulation) |
| OS | Ubuntu 24.04.5 LTS, kernel 7.0.0-1021-aws, `uname -m` = `x86_64`, glibc 2.39 |
| User | `ubuntu` (uid 1000, not root); no `DISPLAY` (headless); extension tests under `xvfb-run -a -s "-screen 0 1280x1024x24"` |
| Node, npm | 22.24.0 (npm 10.9.9) and 24.24.0 (npm 11.21.3); downloaded from nodejs.org with the checksum verified |
| pnpm, OpenSpec | 12.21.0, 2.0.0 |
| Playwright Core | 1.64.1 |
| Browser | Chromium revision 1248, reported version 156.0.8078.4; executable inside the isolated cache (`chromium-1248/chrome-linux64/chrome`) |
| Browser cache | a new `PLAYWRIGHT_BROWSERS_PATH` for each Node version, checked to be absent before installation; installation took 15 s (Node 22) and 14 s (Node 24) |
| Libraries | `ldd` on the executable reported 0 missing libraries |

### Probe and browser runs (identical outcome for both Node versions)

| Check | Node 22.24.0 | Node 24.24.0 |
|---|---|---|
| Probe, 60 s, fresh context and blank page each cycle | exit 0, 410 cycles, no early disconnect | exit 0, 405 cycles, no early disconnect |
| Probe browser (1 PID) | exit code 0, signal null | exit code 0, signal null |
| `browser.e2e.test.js`, 3 consecutive runs, `--forbid-pending` | 3 x exit 0, 23 passing, no pending or failing, 22 s each | 3 x exit 0, 23 passing, no pending or failing, 22, 22, 21 s |
| Browsers per run (expected 2) | 2 launched, 2 exited, all exit code 0 and signal null | 2 launched, 2 exited, all exit code 0 and signal null |

Launches were matched to exits from `DEBUG=pw:browser` in each log, separately from the Mocha summary. PIDs, Node 22: probe 4403; runs 19305 and 19990, 20708 and 21395, 22110 and 22795. Node 24: probe 28291; runs 42996 and 43682, 44397 and 45082, 45798 and 46485.

### `ci:local` with browsers enabled (task 3.3)

`MITTR_SKIP_BROWSER` was not set. Both runs ended `smoke: all checks passed` with no "Managed Chromium missing" message and no "Browser test failed" line.

| Item | Node 22.24.0 | Node 24.24.0 |
|---|---|---|
| Exit and duration | exit 0, 178 s | exit 0, 166 s |
| scripts (distribution) | 6 pass, 0 fail, 0 skipped | 6 pass, 0 fail, 0 skipped |
| protocol | 192 pass, 0 fail, 0 skipped | 192 pass, 0 fail, 0 skipped |
| core | 528 pass, 0 fail, 0 skipped | 528 pass, 0 fail, 0 skipped |
| webview-ui | 373 passed | 373 passed |
| host | 921 passing, 22 pending | 921 passing, 22 pending |
| server | 51 passing | 51 passing |
| extension (VS Code 1.151.1, Xvfb) | 100 passing (9 s), no timeouts | 100 passing (8 s), no timeouts |
| cli | 216 passing, 3 pending | 216 passing, 3 pending |
| OpenSpec | `validate --strict --all`: 33 passed, 0 failed | 33 passed, 0 failed |
| Browser launches during the run | 2 launched, 2 exited, 0 abnormal | 2 launched, 2 exited, 0 abnormal |
| Lint | 0 errors; 2 `curly` warnings (`apps/webview-ui` 22:27, `packages/host` 170:31) | the same |

The pending host and CLI cases are the same 22 and 3 seen on macOS and in the emulated run. They are not browser tests.

### How this host was prepared

The Chromium and VS Code system libraries were installed on this host before the run, from the package list that `playwright-core install-deps chromium` had installed on the first host (34 packages), plus `libgtk-3-0t64 libxss1 libgbm1 libnss3 libasound2t64 libsecret-1-0 libx11-xcb1 libxkbfile1`. Base tools came from `apt` (`git curl xz-utils python3 xvfb ca-certificates`). The script did not install them, and it would have stopped at the `ldd` check if any were missing.

## Failed attempts (kept as the rules require)

Attempts 1 and 2 were caused by host preparation and a script bug, not by the code under test. The extension timeouts in attempts 3 and 4 are not explained (see below).

| # | Host | What happened | Cause | Action |
|---|---|---|---|---|
| 1 | burstable | Both Node versions stopped at the library check: Chromium needed `libatk`, `libatk-bridge`, `libcups`, `libasound`, `libcairo`, `libpango`, `libXcomposite` and more | A fresh Ubuntu image has none of them | Ran `playwright-core install-deps chromium` (the fix the design names) and checked `ldd`: 0 missing |
| 2 | burstable | Probe exit 1 with 0 launches on both versions; `ci:local` failed on Node 22 and was stopped by hand on Node 24 | The probe script resolved `probe.cjs` relative to a directory it had left (`MODULE_NOT_FOUND`, a script bug). The VS Code used by extension tests could not start: `libgtk-3.so.0` missing (exit 127) | Fixed the script to use an absolute path and to fail loudly if the copy fails; installed the VS Code libraries and checked `ldd` |
| 3 | burstable | Probe pass, e2e 3 x pass (23 passing, about 88 s each); `ci:local` exit 1 on both Node versions: 2 failing in the extension tests (93 passing), with `Timeout of 2000ms exceeded` in `quick-actions.test.ts` (`Explain captures the selected lines ...` and its `after each` hook). pnpm then stopped the other packages with SIGTERM: the CLI browser tests had started and two were reported as "Browser test failed" after being cut off, so the CLI result and smoke are not usable from this attempt | Under investigation, see below | Moved to a compute host |
| 4 | burstable | Extension tests alone, Node 24, 3 consecutive runs: pass (100 passing, 11 s); then 1 failing (99 passing, 40 s); then 2 failing (93 passing, 37 s), the same timeouts | Same as 3 | The runs were made to see whether the failure repeats outside `ci:local`; it does, but not on every run |
| 5 | compute | The passing run above | | |

A separate attempt under Docker emulation on the same day also saw the same two timeouts in one full run (run 2 in `linux-emulated-ci-local.md`); emulation runs are not counted in this record.

### About the timeout (what is and is not established)

- On the burstable host the instance reported 0% burst capacity for the whole run and CPU use held at about 30%. The e2e suite took about 88 s per run there against 22 s on the compute host, and the extension suite took more than a minute against 8 to 9 s.
- The 2000 ms limit is Mocha's default for those tests. The failing test passed on the first solo run and failed on later ones as load rose.
- Established: on the CPU-limited host the extension tests timed out in 4 of the 5 runs that reached them (`ci:local` on Node 22 and on Node 24, and the second and third solo runs on Node 24; the first solo run passed). On the compute host they did not time out in either `ci:local` run (Node 22 and Node 24). Each host and Node version was run only a few times, so this is not a failure rate.
- Not established: that the test is correct under load. Two things changed at once (the host and the CPU limit), and the time spent in `extension().activate()` inside the test `setup` was not measured. The test and its timeout were not changed. A test that can fail under a slow CI host should be examined as its own task.

## Requirements not met or not verified

1. **Offline rerun with the same cache** (task 2.1, referenced by `design.md`): not run. The script needs `unshare -rn`, which Ubuntu 24.04 refuses to unprivileged users here (`apparmor_restrict_unprivileged_userns=1`). It must be done by hand on a host where the network can be cut.
2. **Sandbox compatibility:** a launch with `chromiumSandbox: true` failed on both hosts with `browserType.launch: Target page, context or browser has been closed`. The suites use Playwright's default, which runs Chromium without its sandbox, so the suites do not exercise it. The cause of the failed launch was not investigated (it may be the same user-namespace restriction). Task 3.2 asks to verify sandbox compatibility; this result is recorded as a failed informational check, not a pass.
3. **Display state:** only `DISPLAY` (unset) and `XDG_SESSION_TYPE` (`tty`) were recorded. The suites are headless, and the extension tests ran under Xvfb.
4. **One commit across four combinations:** macOS ran on `9400146`, Linux on `1bc72aa`. To meet the task text exactly, the macOS combinations must be repeated on `1bc72aa` (or Linux on `9400146`).
5. **Browser version string:** the managed Chromium reports 156.0.8078.4 on Linux x86_64, the same as macOS. `design.md` says an earlier Linux ARM64 experiment reported 156.0.8078.80. The design says to compare the managed revision, 1248, and it matches. The reason for the different string was not investigated.
6. **Provisioning of the passing host:** the system libraries were installed beforehand (see above), so that run does not show the library installation path; attempts 1 and 2 do, on the other host.
7. **Timing of the rule "before merging the default switch":** the default switch was merged in #193 on 2026-12-16, before this evidence existed. The task text asks for the matrix before that merge. This record is therefore after the fact.

## What these results allow, and what they do not

- They show that on native Linux x86_64 with Node 22 and 24, run as a normal user, the managed Chromium launches, the probe and three consecutive browser suites pass with every browser exiting with code 0 and no signal, and `ci:local` with browsers enabled passes including CLI smoke, on a host that is not CPU-limited.
- They do not by themselves complete task 3.2, because of items 1 and 2 above, or task 3.3, because of item 4. Whether to accept the sandbox and offline gaps, or to close them first, is for the maintainers. Ticking the tasks and archiving the change are separate steps after review.

## Cloud resources

Two Lightsail instances and one key pair were created for this work and deleted afterwards. Each carried an `owner=assistant-temp` tag, which was checked before deletion. The account's other instances, key pairs, static IPs and disks were left unchanged and checked after.
