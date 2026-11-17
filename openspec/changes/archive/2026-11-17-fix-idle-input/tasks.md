## 1. The controller

- [x] 1.1 Hand the guard from `starting` to `running` with the generation check in `send`, as designed; tests with a fake history store whose save is held open: a `send` accepted right after the idle state while the previous save is pending, a mode change and an undo accepted in the same moment, and the existing "a second send while the first is starting is ignored" test still passes
- [x] 1.2 Pin down that saves stay in request order (the conversation store already queues them; no controller change): tests with a fake folder whose first write is slower than the second (the newest text is stored last), and a failing save does not block the next one
- [x] 1.3 Run the whole `packages/host` suite and verify every existing test passes unchanged (dispose, New chat, history, undo, modes)

## 2. The workaround and the checks

- [x] 2.1 Remove the wait for the saved file and the sleep from `packages/cli/src/test/serve.e2e.test.ts` (send right after the idle state); run that file 10 times in a clean clone and verify every run passes
- [x] 2.2 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; `openspec validate fix-idle-input --strict` and `openspec validate --strict --all`; verify the CI run on the pull request is green (CI run 44036239534 green, 2m26s: https://github.com/techflowasia/mittr-coder/actions/runs/44036239534)
