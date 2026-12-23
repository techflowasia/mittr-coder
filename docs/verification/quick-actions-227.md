# Issue #227: controlled Linux quick-action timings, 2026-12-22

The 0.5 CPU quota reproduced the timeout on one host. All ten unrestricted suites passed (103 tests each). All ten limited suites failed in the Explain after-each hook; nine also failed in the body while waiting for editor open. The tenth (22L3) completed the body. No setup timed out.

## Conditions and checks

One native Linux x86_64 Lightsail Ubuntu 24.04 VM (4 vCPU, 8 GB), one build of `fc2b039` plus the uncommitted test instrumentation. The three quick-action source hashes matched the local files. pnpm 12.21.0, frozen lockfile, build under Node 24.24.0. Cached VS Code 1.151.1 (embedded Node 24.22.3), fresh profiles and workspaces, Xvfb 1280x1024x24. Node 22.24.0 and 24.24.0 refer to the launcher, not separate extension host runtimes.

Each invocation ran `MITTR_QUICK_ACTION_TIMING=1 xvfb-run -a -s '-screen 0 1280x1024x24' node_modules/.bin/vscode-test` from apps/extension in its own systemd service with CPUWeight=100. Checked cgroup v2 cpu.max (U: max 100000, L: 50000 100000), unlimited system.slice parent and sampled membership of logging PIDs. A missing cpu.max stopped the initial preflight; setting CPUWeight activated the controller. A deliberate mismatch then exited 42. Unrestricted Node 24 calibration off/on: 10.99/11.14 seconds, both 103 passing. A single pair cannot establish overhead under load.

Five pairs per launcher, alternating UL/LU starting UL. The SSH connection reset; all 20 results were recovered with matching SHA-256. Log counts matched timing records and all 19 Mocha 2000 ms errors. Per-service nr_throttled deltas were 0 unrestricted and 554–588 limited. The runner was deleted.

## Results

[Per-attempt CSV](quick-actions-227.csv): run = launcher major, quota, pair number. Suite counters repeat for cases 1 (Explain) and 7 (registered command). Blank means no span recorded. Cases 2–7 were not reached under the limit. `late:` means the span was incomplete at the hook boundary and settled later; it does not imply success. Durations below include late settlements. Parent and child spans overlap, and teardown can overlap a timed-out body.

| Phase, median [range] ms | U | L | On-time ends U/L |
|---|---:|---:|---:|
| Setup | 1.22 [0.81–1.71] | 1.12 [0.88–1.82] | 10/10 |
| Activation (already active) | 0.13 [0.09–0.16] | 0.14 [0.08–0.17] | 10/10 |
| Fixtures | 0.42 [0.34–0.66] | 0.50 [0.30–0.78] | 10/10 |
| Body | 460 [315–575] | 3892 [1705–4398] | 10/1 |
| Editor open | 456 [314–573] | 3892 [1704–4397] | 10/1 |
| Direct action | 0.44 [0.38–0.77] | 0.26 (one observation) | 10/1 |
| Teardown | 283 [198–534] | 3347 [2593–4703] | 10/0 |
| Editor close | 281 [197–533] | 3346 [2593–4702] | 10/0 |
| Registered dispatch (case 7) | 54.52 [46.80–67.06] | Unreached | 10/0 |

Suite wall times (median) were 10.69 s unrestricted and 59.30 s limited, with fewer tests reaching execution under the limit. The editor waits account for nearly all elapsed body and cleanup time. This isolates the effect of the shared CPU budget on this runner, not the original burstable host or the internal cause of VS Code latency. Separate editor lifecycle checks from action logic in a follow-up. The deadline and assertions were retained.

Local verification on the same instrumented working tree before report edits: macOS ARM64, Node 24.21.0. Diagnostics off: `pnpm run compile` and `pnpm run ci:local` (including `pnpm test`) passed, 103 extension tests, 33 OpenSpec items, CLI smoke passed. Linux trials ran only the extension suite, not full CI.

Skipped checks in `ci:local`: 22 host and 3 CLI tests were pending, all live-provider tests that need `MITTR_LIVE=1`; none were run.

A later macOS run with diagnostics on had one failure outside quick actions (102/103): the EditorBuffers undo test reported that the test window never got operating-system focus. A rerun under `caffeinate` passed 103/103. The cause was not isolated.

## After raising the deadline, 2026-12-23

The "Editor quick actions in the editor" suite now has a 15,000 ms deadline. Assertions, test order and product code are unchanged.

One native Linux x86_64 Lightsail Ubuntu 24.04.5 VM (`c_xlarge_1_0`, 4 vCPU, 8 GB), an existing instance that was reused and deleted after the runs. A copy of the working tree on `fa590e5` with the change (test file SHA-256 `ab15404f931d006c057f9184778432218e40090831882ed622093032a682a9af`, matching the local file), Node 24.24.0, pnpm 12.21.0 frozen lockfile, VS Code 1.151.1. Same `vscode-test` command, systemd service and `CPUWeight=100` as above, with diagnostics on. cgroup v2 `cpu.max` was read in every run.

| Run | cpu.max | Exit | Tests passing | Mocha timeouts | nr_throttled | Wall s | Worst body ms | Worst teardown ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| U1 | max 100000 | 0 | 103 | 0 | 0 | 19 | 446 | 343 |
| L1 | 50000 100000 | 0 | 103 | 0 | 662 | 68 | 3605 | 3198 |
| L2 | 50000 100000 | 0 | 103 | 0 | 656 | 67 | 4088 | 2194 |
| L3 | 50000 100000 | 0 | 103 | 0 | 649 | 67 | 4597 | 3098 |
| L4 | 50000 100000 | 0 | 103 | 0 | 657 | 67 | 4203 | 3098 |
| L5 | 50000 100000 | 0 | 103 | 0 | 639 | 66 | 4105 | 2195 |

All seven cases in the suite ran and every timing span finished in all six runs. In every limited run the worst body and the worst teardown were still longer than the old 2,000 ms default, so the pass depends on the new deadline. These are five runs on one host with a fixed quota: they do not explain the original burstable host, or why VS Code takes this long to open and close an editor.

Local check of the same change: macOS ARM64, diagnostics off, `pnpm run compile` and `pnpm run ci:local` passed (103 extension tests, 33 OpenSpec items, CLI smoke). The 22 host and 3 CLI live-provider tests that need `MITTR_LIVE=1` were skipped.
