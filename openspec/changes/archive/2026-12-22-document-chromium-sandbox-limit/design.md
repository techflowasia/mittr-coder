# Design

## Context

See proposal.md for the reason. The evidence is [the Linux x86_64 record](../../../../docs/verification/linux-x86-64-offline-and-sandbox-8a1d1bb.md): one host (Ubuntu 24.04.5, kernel 7.0.0-1021-aws), Node 22.24.0 and 24.24.0, a normal user. The README's browser section already covers installation, `--with-deps`, `PLAYWRIGHT_BROWSERS_PATH` and troubleshooting, and says nothing about the sandbox.

`use-playwright-managed-chromium` is not archived. It has a delta for the requirement "A missing browser is never skipped silently". That delta and this one touch the same capability.

## Goals / Non-Goals

**Goals:**
- Tell a contributor, in the README, what the suites do about the sandbox and what was observed.
- Keep the text to what was observed, and keep it free of security advice.

**Non-Goals:**
- Changing how any suite launches Chromium.
- Documenting how to make the sandbox work on a host.

## Decisions

**1. Use `## ADDED Requirements`, not `MODIFIED`.** A `MODIFIED` block must copy a whole existing requirement. The only nearby one is the requirement that the other change already modifies, so a second change would collide with it and the archive order would matter. A new requirement with a unique name has no such dependency, and the two changes can archive in either order. Alternative: fold it into that requirement. Rejected for the collision, and because it is a different behavior.

**2. No `sysctl` or AppArmor command in the text.** The record shows that setting the sysctl to 0 made the launch work, but only on a disposable VM that was deleted afterwards. Whether to relax it on a real machine is the owner's security decision, and the record does not recommend it. The text states that the setting is the owner's and stops there. Alternative: show the command with a warning. Rejected: a command in a contributor README is read as advice, and a warning does not change that.

**3. State only what was observed.** The text names Ubuntu 24.04 under default AppArmor settings. "Ubuntu 23.10+" appears in Chromium's own message and was not tested, so the text does not claim it as tested. If it quotes that message, it says whose it is. Other distributions, kernels, Windows and macOS are not mentioned as tested. Also, an AppArmor profile that allows the browser was not tried, so the text does not say there is no other way.

**4. Edit the root `README.md` only, plus one sentence in `docs/architecture.md`.** Contributor setup lives in the root README. `apps/extension/README.md` is for extension users and does not describe the browser suites.

**5. Check the implementation by search.** In the implementation PR: grep the README for the sandbox text and for the phrase "No usable sandbox"; grep it to confirm it has no `sysctl`, `aa-` or `apparmor_parser`; read the paragraph against the three scenarios. Then run `pnpm run ci:local`. There is no code, so there is no new test.

## Risks / Trade-offs

- [The text reads as a claim about all Ubuntu or Linux] → Name the one observed combination and say others were not tested.
- [A reader takes "belongs to the machine's owner" as a hint to change it] → Give no command or setting name to change; point to the machine's owner or administrator.
- [The observation goes stale with a new Ubuntu, kernel or Chromium] → Say it was observed on one host, with the record linked, so a reader can judge its age.
- [The other change edits the same README section] → Keep this paragraph separate. If they conflict at merge, resolve it by hand in the implementation PR.
