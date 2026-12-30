# Issue #236: quick-action logic suite on a 0.5 CPU Linux host, 2026-12-27

The three logic cases (the `.env` refusal, the no-selection warning, and the non-empty-box warning) stayed well under the 2,000 ms default deadline in all five limited runs. The split test file reduced the suite wall time from 35–38 s to 32–35 s and the worst body time from 3.9 s to 3.8 s. All eleven runs passed 103/103 tests.

## Conditions and checks

One native Linux x86_64 Lightsail Ubuntu 24.04.5 VM (`c_xlarge_1_0`, 4 vCPU, 8 GB, ap-southeast-1a), tagged `owner=assistant-temp` and `issue=236`. The instance was deleted after the runs. Node 24.24.0, pnpm 12.21.0 frozen lockfile, VS Code 1.151.1 cached. The repo was exported from `6877f36` (develop) to `~/qa236/src`, dependencies installed, compile passed.

Each invocation ran `MITTR_QUICK_ACTION_TIMING=1 xvfb-run -a -s '-screen 0 1280x1024x24' node_modules/.bin/vscode-test --slow 0` from apps/extension in its own systemd service with `CPUWeight=100`. The limited runs used `CPUQuota=50%`; the unlimited run used no quota. cgroup v2 `cpu.max` was read in every run: `50000 100000` for limited, `max 100000` for unlimited. Throttling counters were sampled per second into `<label>.meta.cpu.stat.samples`.

The driver script `~/qa236/run.sh <label> <l|u> <index>` samples the cgroup `cpu.stat` per second. The cgroup disappears after the unit stops, so "after" reads fail; the samples are the throttling record.

## Results

All eleven runs passed 103/103 tests, 0 failing. The logic suite has three cases; the real-editor suite has seven. The logic cases are timed by Mocha's reporter; the real-editor cases are timed by `MITTR_QUICK_ACTION_TIMING=1` diagnostics.

### Unlimited baseline (u1)

| Run | cpu.max | Exit | Tests passing | Wall s | Logic ms | Body max ms | Teardown max ms | nr_throttled |
|---|---|---:|---:|---:|---|---:|---:|---:|
| u1 | max 100000 | 0 | 103 | 5 | 1,1,1 | 434 | 229 | 0 |

### Limited runs, current split file (l1–l5)

| Run | cpu.max | Exit | Tests passing | Wall s | Logic ms | Body max ms | Teardown max ms | nr_throttled | throttled_usec |
|---|---|---:|---:|---:|---|---:|---:|---:|---:|
| l1 | 50000 100000 | 0 | 103 | 33 | 0,0,1 | 2706 | 2397 | 550 | 139,114 |
| l2 | 50000 100000 | 0 | 103 | 35 | 3,1,0 | 3794 | 1807 | 559 | 141,736 |
| l3 | 50000 100000 | 0 | 103 | 34 | 0,0,0 | 3103 | 3099 | 554 | 141,529 |
| l4 | 50000 100000 | 0 | 103 | 32 | 0,1,1 | 3402 | 2501 | 547 | 138,257 |
| l5 | 50000 100000 | 0 | 103 | 32 | 2,1,0 | 2608 | 2901 | 550 | 139,157 |

### Limited runs, pre-split file `fdbbe74` (b1–b5)

The pre-split test file (SHA-256 `ab15404f931d006c057f9184778432218e40090831882ed622093032a682a9af`, matching the local `git show fdbbe74:...`) was compiled to `out/test/quick-actions.test.js` and run five times. The pre-split file has no separate logic suite, so the logic case times are empty.

| Run | cpu.max | Exit | Tests passing | Wall s | Logic ms | Body max ms | Teardown max ms | nr_throttled | throttled_usec |
|---|---|---:|---:|---:|---|---:|---:|---:|---:|
| b1 | 50000 100000 | 0 | 103 | 38 | — | 3498 | 2598 | 597 | 149,934 |
| b2 | 50000 100000 | 0 | 103 | 35 | — | 3495 | 2702 | 576 | 145,283 |
| b3 | 50000 100000 | 0 | 103 | 35 | — | 3907 | 3195 | 575 | 144,450 |
| b4 | 50000 100000 | 0 | 103 | 36 | — | 3399 | 1805 | 585 | 148,402 |
| b5 | 50000 100000 | 0 | 103 | 37 | — | 3294 | 1804 | 597 | 148,288 |

## Findings

1. **The logic cases stay under the 2,000 ms deadline.** In all five limited runs, the three logic cases took 0–3 ms each. The deadline is 2,000 ms; the margin is over 600×.

2. **The split reduced suite wall time.** The pre-split file took 35–38 s; the split file took 32–35 s. The worst body time dropped from 3.9 s to 3.8 s. The throttling counts were similar (547–597 periods per run), because the main work is the editor lifecycle, not the logic.

3. **The editor lifecycle dominates.** The real-editor suite (seven cases) accounts for nearly all the elapsed time. The worst body and teardown times (2.6–3.9 s) are longer than the old 2,000 ms default, which is why the real-editor suite has a 15,000 ms deadline (added in `3d7f0a2`). The logic suite has no such deadline and still passes easily.

4. **Throttling is consistent.** The limited runs were throttled for 138–150 s per run (138–150 million microseconds). The unlimited run had 0 throttling.

## Method notes

- The logic suite times come from Mocha's reporter (the `✔` lines with `(Nms)`). The real-editor suite times come from `MITTR_QUICK_ACTION_TIMING=1` diagnostics, which record `body`, `teardown`, `open`, `close`, `dispatch`, and `direct` phases.
- The pre-split file was fetched from `fdbbe74` and verified by SHA-256. The current file was saved at `~/qa236/after-quick-actions.test.ts` on the host.
- The instance was tagged `owner=assistant-temp` and `issue=236` and deleted after the runs. The key pair `qa236-assistant-temp` was also deleted.
- Local evidence (SSH key, source tarball, results tarball) is kept at `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/qa236/` until the user confirms deletion.

## Comparison with #227

Issue #227 measured the real-editor suite on the same host size (`c_xlarge_1_0`) with the same quota. The worst body time was 3.6–4.6 s and the worst teardown was 2.2–3.2 s. The current split file shows similar numbers (body 2.6–3.8 s, teardown 1.8–3.1 s), confirming that the editor lifecycle is the bottleneck and the logic split did not change the real-editor behavior.

The #227 report also showed that the real-editor suite needed a 15,000 ms deadline to pass under the 0.5 CPU limit. The logic suite, which opens no editor, passes easily under the default 2,000 ms deadline.