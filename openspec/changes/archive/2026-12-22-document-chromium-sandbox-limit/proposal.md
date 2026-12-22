# Proposal

## Why

Phase 5 follow-up (other hosts, `docs/architecture.md`), the same phase as `use-playwright-managed-chromium`. The CLI browser suites launch Chromium with Playwright's default, which is no sandbox. On a native Linux x86_64 host, a launch with `chromiumSandbox: true` failed on Ubuntu 24.04.5 (kernel 7.0.0-1021-aws, Node 22.24.0 and 24.24.0, normal user). With the default `apparmor_restrict_unprivileged_userns=1`, Chromium reported "Chromium sandboxing failed!" and "No usable sandbox!", and the kernel log showed an AppArmor `DENIED` for `capable` `sys_admin` from `chrome` in the `unprivileged_userns` profile. With that one sysctl set to 0 on a disposable VM, the launch succeeded and exited 0 on both Node versions. See [the verification record](../../../../docs/verification/linux-x86-64-offline-and-sandbox-8a1d1bb.md).

The README does not mention this. A contributor who sees "No usable sandbox" has no way to tell that the cause is the machine's setting and not the suites. The verification record lists this as a documentation follow-up left to the maintainers.

The "Ubuntu 23.10+" wording comes from Chromium's own message. It was not tested.

## What Changes

- Add one paragraph to the browser section of `README.md`, near the Playwright setup text (around line 161). It says the suites run Chromium without its sandbox (Playwright's default) and that a sandbox-on launch was observed to fail on Ubuntu 24.04 under default AppArmor settings. It says that setting belongs to the machine's owner and gives no command to relax it.
- Add one sentence to the "Browser checks:" item in `docs/architecture.md` (around line 209) that states the same limit and links to the README.
- Add one requirement to `continuous-integration` that fixes what this text states and what it must not advise.

Both text edits come in the implementation PR. This planning PR changes only files under `openspec/changes/document-chromium-sandbox-limit/`.

Out of scope:
- Changing the launcher or the sandbox setting of any suite.
- Any `sysctl` or AppArmor command, or advice to harden or relax a machine.
- Other distributions or kernels, and Windows. None were tested.
- The `apps/extension` README.
- Ticking or archiving `use-playwright-managed-chromium`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `continuous-integration`: add one requirement for what the browser setup text says about the sandbox limit. No existing requirement is changed.

## Impact

Documentation only: `README.md` and `docs/architecture.md`, in the implementation PR. No code, test, dependency, runtime or public API change. Contributors on Ubuntu 24.04 get an explanation for a failure they can meet only if they enable the sandbox themselves.

## Review and rollout

1. This spec PR holds planning artifacts only: proposal, specs, design and tasks.
2. Wait for explicit confirmation that it has merged. An open PR or passing local checks is not approval.
3. Create a new implementation branch from the updated `develop` and confirm the merged change is present.
4. Edit `README.md` and `docs/architecture.md`, run `pnpm run ci:local`, and open a separate PR.
5. Archive this change after the implementation PR has merged.
