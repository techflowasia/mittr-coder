# Tasks

## 1. Split the suite

- [ ] 1.1 Move the refusal, no-selection and chat-not-filled cases into a new "Editor quick action logic" suite that uses a stand-in editor and no activation, keeping their assertions.
- [ ] 1.2 Keep the selection capture, Fix problems read, editor-of-invocation lookup and registered-command cases in "Editor quick actions in the editor" with a real editor, the 15,000 ms deadline and the timing diagnostics.

## 2. Verification

- [ ] 2.1 Run `pnpm run compile` and the extension tests locally, and check every case still runs with the same assertions.
- [ ] 2.2 Run `pnpm run ci:local` locally with diagnostics off and record the commit, environment and skipped checks.
- [ ] 2.3 Record in the pull request how the logic suite's time compares with before the split, from the macOS run. A 0.5 CPU run is not part of this change; it needs a new Linux host and is a separate decision.
