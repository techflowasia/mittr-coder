# `ci:local` on Linux x86_64 under emulation (not a native Linux result)

**Status: recorded, partial. This is not native Linux evidence and does not complete tasks 3.2 or 3.3 of `use-playwright-managed-chromium`.**

- Date: 2026-12-20
- Commit tested: `7c6e2c9` (merge of #213, `develop`), exported with `git archive` into a separate folder. The repository working tree was not changed.
- Run by: an assistant, from a Mac, with Docker Desktop. The maintainer asked for it.

## Environment

| Item | Value |
|---|---|
| Host | macOS on Apple silicon (arm64) |
| Container | Docker Desktop, image `mittr-undo-linux:amd64vsc` (id `sha256:54dfa59136cf13389...`), run with `--platform linux/amd64` |
| Guest | Debian GNU/Linux 12, `uname -m` = `x86_64`, kernel `7.0.14-linuxkit`, 8 CPUs, about 12 GB RAM |
| CPU as the guest sees it | `VirtualApple @ 2.50GHz` (so x86_64 is emulated, not native) |
| Node / pnpm | v24.24.0 / 12.21.0 (the macOS run used Node v24.21.0) |
| OpenSpec | 2.0.0, installed in the container with `npm install -g @fission-ai/openspec@2.0.0` (it was not in the image) |
| Display | `xvfb-run -a -s "-screen 0 1280x1024x24"` |
| VS Code for extension tests | 1.151.0 linux-x64, already in the image |
| Browser | Playwright Chromium 1248, installed with `pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium` |
| User | root |

## Result

Run 3 of 3 passed: `pnpm run ci:local`, exit 0, 503 seconds.

| Package | Result |
|---|---|
| scripts (distribution) | 6 pass, 0 fail, 0 skipped |
| protocol | 192 pass, 0 fail, 0 skipped |
| core | 528 pass, 0 fail, 0 skipped |
| webview-ui | 29 files, 373 tests passed |
| host | 921 passing, 22 pending |
| server | 51 passing |
| extension (in VS Code, under Xvfb) | 100 passing |
| cli | 216 passing, 3 pending |
| OpenSpec | `openspec validate --strict --all`: 33 passed, 0 failed |
| pack and smoke | passed (`smoke: all checks passed`) |
| lint | 0 errors; 2 `curly` warnings (`apps/webview-ui` 22:27, `packages/host` 170:31), the same two seen on macOS |

- The 3 pending in cli are the tests that call a real model: a real answer on standard output, a tool read answered from the file, and a real stream on `/api/events`. They are skipped by their own design, not by `MITTR_SKIP_BROWSER`.
- The 22 pending in host were not itemized. Their cause was not checked.
- The browser end-to-end suites ran (no `Managed Chromium missing` in the run 3 log).

## The two earlier runs failed

I did not change any code or test. Both runs were repeated after installing missing tools.

1. **Run 1, exit 1 (353 s).** Two cli browser tests failed: `Managed Chromium missing (linux/x64, Node v24.24.0)`. Chromium was not installed in the image. Cause known: the message names it. Fix: install Chromium as above.
2. **Run 2, exit 1 (341 s), Chromium installed.** Two extension tests failed with `Timeout of 2000ms exceeded`: "Editor quick actions in the editor" → "Explain captures the selected lines of the editor it ran in, opens the chat, and sends no problems", and its "after each" hook. The cli run was then ended with SIGTERM, because pnpm stops the other packages when one fails. **Cause not confirmed.**
   - What was seen: the extension suite alone passed 100/100 in 69 s and again in run 3. The cli suite alone, with Chromium, passed 216 (3 pending) in 209 s.
   - Hypothesis, not proven: in run 2, the extension suite ran alongside the cli suite that was loading Chromium, in an emulated guest, and the 2-second test timeout was too tight.
   - I did not repeat run 2 to measure how often it happens, and I did not raise any timeout. The test may be flaky under load or emulation; this is not ruled out.

## Limits: what this is not

- **Not a native Linux x86_64 host.** The CPU is emulated on arm64. Timing, I/O and the Chromium sandbox behave differently from a real machine. Task 3.2 asks for a second, native Linux x86_64 host and says to keep ARM64 Docker results separate; this is that kind of result, and it stays separate.
- **Node 22 was not run.** Tasks 3.1 to 3.3 need Node 22 and 24. This covers Node 24 only: one of the four combinations, and not on real hardware.
- **Not the task 3.3 record.** Task 3.3 needs the full four-combination matrix with browser PIDs, exit codes and signals, a 60-second probe and three consecutive full browser runs per version. None of that was done here. Only one full run passed, after two that did not.
- **Durations are emulated** and are not a performance baseline.
- The extension tests print many `dbus` errors in the container (no system bus). They did not fail a test.
- Windows was not run.
- Run as root, so no result about running as a normal user or with the Chromium sandbox on.

## Logs

Kept on the machine that ran them, outside the repository, in `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/`. They are not committed, so they can be deleted. The first 16 characters of each SHA-256:

| Log | SHA-256 (first 16) |
|---|---|
| `ci-linux-amd64-emulated-7c6e2c9.log` (run 1) | `2e60c6f43d78cf7f` |
| `ci-linux-amd64-emulated-7c6e2c9-run2.log` (run 2) | `e20f245f0087b5aa` |
| `ci-linux-amd64-emulated-7c6e2c9-run3.log` (run 3, passed) | `769ba2db9623d701` |
| `linux-cli-with-chromium.log` (cli alone, passed) | `9cdeabbdbd2e474b` |

## What would close the gap

Run the task 3.2 and 3.3 procedure on a native Linux x86_64 host with Node 22 and 24, one commit for all four combinations, and record it in the implementation PR. If the extension timeout in run 2 shows again, find its cause before changing the test.
