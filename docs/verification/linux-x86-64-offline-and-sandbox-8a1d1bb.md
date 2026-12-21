# Native Linux x86_64: offline rerun and sandbox check on `8a1d1bb` for `use-playwright-managed-chromium` (task 3.2)

**Status: recorded. This document does not tick any task.** It addresses items 1 and 2 of "Requirements not met" in [the Linux x86_64 record](linux-x86-64-native-managed-chromium.md): the offline rerun with the same cache and the sandbox-on launch. The other items there are not changed by this run.

This is a sanitized summary. Raw logs contain local paths and are not published.

- Date: 2026-12-21 (first script start 03:29 UTC by the host clock; the last offline run finished about 03:47 UTC)
- Commit tested: `8a1d1bb` (`develop`, merge of #218). It differs from `1bc72aa` only by the two documents under `docs/verification/`. Sources were exported with `git archive` per Node version. Dirty: no.
- Run by: an assistant, at the maintainer's request and approval of a temporary cloud host. The host was deleted afterwards.
- These results do not replace the `1bc72aa` runs. The four-combination matrix stays on `1bc72aa`.

## Environment

| Item | Value |
|---|---|
| Host | Cloud VM, x86_64, Intel Xeon Platinum 8124M, 2 vCPU, 3.7 GiB RAM; `systemd-detect-virt` = `amazon`; compute-class (not burstable) |
| OS | Ubuntu 24.04.5 LTS, kernel 7.0.0-1021-aws, glibc 2.39 |
| User | normal user (uid 1000), not root, for all browser runs. Root was used only to create the network namespace and to install packages |
| Display | none (`DISPLAY` unset, `XDG_SESSION_TYPE=tty`). Headless; Xvfb is installed but was not used (no `ci:local` run) |
| Node | 22.24.0 (npm 10.9.9) and 24.24.0 (npm 11.21.3) |
| pnpm, OpenSpec | pnpm 12.21.0, OpenSpec 2.0.0 |
| Playwright Core | 1.64.1 |
| Browser | Chromium revision 1248, reported version 156.0.8078.4; executable inside the isolated cache of each Node version |
| Browser cache | a new `PLAYWRIGHT_BROWSERS_PATH` per Node version, checked absent before install; installation took 15 s each |
| Packages installed first | `git curl xz-utils python3 xvfb ca-certificates` |

## Failed attempt (kept as the rules require)

| # | What happened | Cause | What I did |
|---|---|---|---|
| 1 | The script stopped on both Node versions before the probe: `ldd` reported 10 missing shared libraries (`libatk-1.0`, `libatk-bridge-2.0`, `libcups`, `libasound`, `libcairo`, `libpango-1.0`, `libXcomposite`, `libXdamage`, `libXfixes`, `libatspi`) | A fresh Ubuntu 24.04 image does not have the libraries Chromium needs. Same cause as the first attempt on the earlier Linux hosts | I ran `playwright-core install-deps chromium` with sudo (the dependency-only form of the `--with-deps` option in the README; it installs the system packages and fonts, not the browser). `ldd` then reported 0 missing. I moved the first output aside, and started again with a new output folder, so the second run downloaded Chromium into a cache that did not exist before |

Unlike the earlier compute host, the libraries were therefore **not** installed before the first run. This run shows the failure and the fix on a clean image.

## Results of the rerun (`SKIP_CI=1`, so task 3.3's `ci:local` was not run)

| Check | Node 22.24.0 | Node 24.24.0 |
|---|---|---|
| Libraries not found by `ldd` | 0 | 0 |
| Probe, 60 s | exit 0, 249 cycles, no early disconnect | exit 0, 248 cycles, no early disconnect |
| Probe browser (1 PID) | PID 5280, exit 0, signal null | PID 19355, exit 0, signal null |
| `browser.e2e.test.js` x3, `--forbid-pending` | 3 x exit 0, 23 passing, no pending or failing; 28, 29, 28 s | 3 x exit 0, 23 passing, no pending or failing; 29, 28, 29 s |
| Browsers per run (expected 2) | 2 launched, 2 exited; PIDs 14341 15027, 15733 16418, 17127 17812 | 2 launched, 2 exited; PIDs 28667 29467, 30232 31033, 31800 32543 |
| Every exit | exit code 0, signal null | exit code 0, signal null |

## Offline rerun with the same cache (new result)

The script's own offline step needs `unshare -rn` as a normal user, which Ubuntu 24.04 refuses (`apparmor_restrict_unprivileged_userns=1`); it printed "NOT RUN" on both Node versions. I did it by hand instead:

- `sudo unshare -n` created a new network namespace. Inside it: one interface (`lo`, brought up), 0 routes, a request to the browser download host returned no HTTP status (curl code 000), and the download host name did not resolve.
- The browser itself ran as the normal user (`setpriv` to uid 1000) in that namespace, with the **same** `PLAYWRIGHT_BROWSERS_PATH` as the earlier runs and `DEBUG=pw:browser`.

| Check | Node 22.24.0 | Node 24.24.0 |
|---|---|---|
| Probe, 60 s | exit 0, 247 cycles, no early disconnect; 1 browser, PID 33606, exit 0, signal null | exit 0, 246 cycles, no early disconnect; 1 browser, PID 42656, exit 0, signal null |
| `browser.e2e.test.js`, 1 run, `--forbid-pending` | exit 0, 23 passing; 2 browsers, PIDs 52512 53195, both exit 0, signal null | exit 0, 23 passing; 2 browsers, PIDs 53953 54636, both exit 0, signal null |

Limits of this result:
- The offline e2e was run once per Node version, not three times (the task asks for three runs of the normal checks, which are in the table above).
- It shows that a cached revision runs with no network. It does not show what happens with an empty cache and no network; that case is the "Managed Chromium missing" guidance, which the unit tests cover.
- The namespace was created as root, so it does not prove the unprivileged `unshare -rn` path works on this distribution. It does not (see above).
- macOS was not repeated offline.

## Sandbox compatibility (new result)

The suites use Playwright's default, which starts Chromium without its sandbox. This check launches with `chromiumSandbox: true`, as an informational test.

| Condition | Result |
|---|---|
| Ubuntu 24.04 default, `apparmor_restrict_unprivileged_userns=1` | **Failed** on both Node versions with `browserType.launch: Target page, context or browser has been closed` and `Chromium sandboxing failed!` (diagnosed in detail on Node 24 only) |
| Same host, `kernel.apparmor_restrict_unprivileged_userns=0` (set with `sysctl -w` on this disposable VM, not persisted) | **Launched** on both Node versions (Node 24 PID 51829 and Node 22 PID 52000, reported 156.0.8078.4); each browser exited 0, signal null |

Cause of the default failure, from what was observed on Node 24:
- Chromium wrote `FATAL ... zygote_host_impl_linux.cc:130 No usable sandbox! If you are running on Ubuntu 23.10+ or another Linux distro that has disabled unprivileged user namespaces with AppArmor ...`.
- The kernel log showed, for the same `chrome` process, a `userns_create` event that moved the process to the `unprivileged_userns` AppArmor profile, followed by `DENIED operation="capable" ... capname="sys_admin"` in that profile.
- Changing only that one sysctl made the same launch succeed. I take the restriction to be the cause. I did not test any other distribution, any other kernel setting, or an AppArmor profile that allows the browser instead of turning the restriction off.

This is a statement about the host default, not about the code: with the restriction on (the Ubuntu 24.04 default), a sandbox-on launch cannot work for an unprivileged user, and the suites do not exercise that mode. Relaxing the restriction on a host is a security decision for its owner. I made it only on a VM deleted afterwards, and this document does not recommend it.

## What this changes

- Open item 1 (offline rerun with the same cache): done on Linux x86_64 for Node 22 and 24, by hand with a root-created network namespace. macOS is not covered.
- Open item 2 (sandbox compatibility): the failure now has an observed cause on Ubuntu 24.04 and a passing condition on the same host. Sandbox-on does not work with the distribution's default settings.
- Item 6 of the earlier record (the passing host had its libraries installed beforehand, so that run did not show the installation) is addressed for this run: the failure and the `install-deps` fix are recorded above.

## What is still open (unchanged by this run)

1. **`ci:local` and Xvfb:** not run here. Task 3.3's Linux result is the one on `1bc72aa` from the earlier compute host.
2. **Chromium version string:** 156.0.8078.4 on every platform seen, against 156.0.8078.80 in `design.md` for an earlier Linux ARM64 run. The revision (1248) matches.
3. **After the fact:** the default switch merged in #193 before this evidence existed.
4. **Extension timeout under CPU limit:** the cause of the `quick-actions.test.ts` timeouts on the CPU-limited host is still not established. This run did not execute the extension tests.
5. **Display state:** this host was headless.
6. **macOS offline rerun and sandbox:** not repeated.
7. **Documentation follow-up (not done here):** the README tells readers to add `--with-deps` when libraries are missing, but does not mention that `chromiumSandbox: true` fails on Ubuntu 23.10 and later with the default AppArmor setting. Whether to document that is for the maintainers.

## Host cleanup

The VM and its key pair were deleted after the run, and the account's four pre-existing instances were still present afterwards. The host existed for well under an hour. I did not read the actual charge.

## What this allows

Together with the earlier records, the managed Chromium now has native Linux x86_64 evidence for the probe, three browser runs, `ci:local`, an offline rerun with a cache, and a sandbox check with a known cause. Whether the remaining open items are accepted, and whether tasks 3.2 and 3.3 are ticked, is for the maintainers; ticking and archiving are separate steps after review.
