# Experimental Cua Driver build: PR #8671

User authorized building an isolated driver and real VS Code verification,
accepting completeness only when the driver returns `elements_complete: true`.

- Source: https://github.com/trycua/cua/pull/8671
- Exact commit: `fa89c90045447941e9f9ba12d416e5a97f663836`
- Build command, from `libs/cua-driver/rust`: `cargo build --locked -p cua-driver --bin cua-driver`
- Rust 1.91 failed the dependency MSRV check. Rust 1.95.0 was installed in the
  session temporary directory without changing the user's PATH or default
  toolchain. The locked debug build succeeded; binary reports `0.61.4` (the
  version in that PR's source, not the installed release's version).
- Experimental app: `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/CuaDriverPR8671.app`
- Separate bundle ID: `com.trycua.driver.pr8671.local`, locally ad-hoc signed.
- Separate service socket: `/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/pr8671.sock`
- Installed driver and its shared daemon were not replaced or stopped.

The experimental daemon returns `permissions_pending`: its own macOS
Accessibility and Screen Recording approvals are missing. The installed
driver's permissions do not establish permissions for this separate identity.
No permission gate was bypassed. A real VS Code run using this build has not
executed, and no true-completeness result has been obtained.

The recorder now accepts `--driver` to select an isolated executable/transport
wrapper for capture, version reporting and authorization cleanup. Its six
simulated-driver tests pass; this is not evidence of macOS permission or AX
completeness success.

## Bundle-layout correction

Further diagnosis found `bundle::is_executable_inside_cuadriver_app()` checks
for the literal `/CuaDriver.app/Contents/MacOS/` path. The earlier
`CuaDriverPR8671.app` name therefore triggered the unbundled startup path.
The same signed app was copied, without changing its bundle ID or binary, to:

`/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/pr8671-runtime/CuaDriver.app`

The owned daemon was restarted from that location on the same private socket.
The unbundled warning disappeared. A call explicitly targeting that socket
still returned `permissions_pending` (exit 75); bundle-layout correction alone
does not grant macOS consent. Permissions must cover this actual runtime app.
No permissions gate or system-consent refusal was bypassed. No VS Code test
using the experimental driver has passed or executed yet.

## Launch Services diagnosis (2026-12-13)

The fresh internal permission probe returned
`{"accessibility":false,"screen_recording":false}`. The signature verified
with `codesign --verify --deep --strict`; invalid signing was not reproduced.
macOS `tccd` logs instead reported `kLSApplicationNotFoundErr` (-10814),
`failed to find an Application URL`, and `failed to construct bundle` for
`com.trycua.driver.pr8671.local` while running from the temporary directory.
Registering that temporary location alone did not open the permission gate.

The unchanged signed bundle was copied to the persistent, isolated location
`/Users/prawee.won/Applications/CuaPR8671/CuaDriver.app`, registered with
Launch Services, and launched with the private socket. Launch Services now
resolves that exact location by bundle ID; the subsequent 30-second TCC log
sample did not contain the experimental bundle's application-URL errors.
This establishes bundle discovery recovery, not a permission grant.

The installed driver's Settings snapshot showed enabled `cua-driver` and
`CuaDriver` entries, but their names do not prove that either entry authorizes
the experimental bundle ID. The experimental fresh probe still reports both
permissions false, and an explicit call on its private socket still returns
exit 75 (`permissions_pending`). The raw command result was retained outside
the repository as `pr8671-permission-diagnosis.json` in the session temporary
directory. User consent for the persistent app remains required. VS Code
verification remains blocked; there is no experimental raw
`elements_complete: true` result.

## Permission recovery and real VS Code result

After the user granted permissions to the persistent app, the experimental
daemon was relaunched (PID 99763). Calls on the private socket returned
`accessibility: true` and `screen_recording: true`; executable and responsible
bundle ID matched the isolated experimental app. No permission gate was bypassed.

Real VS Code Extension Development Host evidence is retained in
[`2026-12-13-keyboard-pr8671-04`](assets/next-prompt-suggestions/2026-12-13-keyboard-pr8671-04/README.md).
All nine raw AX checkpoint responses report `elements_complete: true` and
`truncated: false`, with screenshots and valid references for four keyboard
actions. **Native completeness acceptance passes for these checkpoints.**
Keyboard suggestion selection remains **inconclusive**: Return did not populate
the composer with a suggestion in the recorded sequence. See the run's
[`review.md`](assets/next-prompt-suggestions/2026-12-13-keyboard-pr8671-04/review.md)
for behavioral observations and limits. Earlier blocked results above are
historical and are not reclassified.

## Later result for the same driver

A later run with this same experimental driver (PID 13317, window 24340)
completed the keyboard sequence: Shift+Tab twice, Enter inserted the suggestion
into the composer, and typing appended ` edited`. All five raw states report
`elements_complete: true`. It is recorded in
[`suggestions-keyboard-focus.md`](suggestions-keyboard-focus.md) and
`assets/next-prompt-suggestions/2026-12-13-keyboard-focus-05/` (merged in #183).
That run supersedes the **inconclusive** keyboard verdict of the
`2026-12-13-keyboard-pr8671-04` run; the `-04` files are unchanged.

## Use on 2026-12-14 and 2026-12-15

Nothing changed. The 2026-12-14 keyboard runs and the 2026-12-15 VoiceOver
attempt used the same build (`0.61.4`, commit
`fa89c90045447941e9f9ba12d416e5a97f663836`) from
`/Users/prawee.won/Applications/CuaPR8671/CuaDriver.app`, the same daemon
(PID 99763) on the private socket, and the same permissions (the preflight
reported `accessibility: true` and `screen_recording: true`). The driver was not
rebuilt, moved or re-granted. Results are in
[Recorded keyboard evidence: 2026-12-14](next-prompt-suggestions.md#recorded-keyboard-evidence-2026-12-14).
