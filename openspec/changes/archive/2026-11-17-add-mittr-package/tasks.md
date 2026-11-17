## 1. Version and build

- [x] 1.1 Set `packages/cli/package.json` to the extension's version and add a test in the CLI package that fails, naming both, when the two versions differ; verify it fails when one is changed and passes when equal
- [x] 1.2 Add `esbuild` as a dev dependency of `packages/cli` (the version already in the lock file), and `*.tgz` and the pack folder to `.gitignore`
- [x] 1.3 The bundle and pack script: bundle the compiled entry into `bin/mittr.js`, copy the page from `packages/server/web`, write the package description from a template (name `mittr`, version, bin, `engines.node` `>=22`, `private`, `UNLICENSED`, `files`, no dependencies and no scripts), add a readme, run `npm pack`; fail with a clear message when the page is not built; verify it produces `mittr-<version>.tgz`
- [x] 1.4 A check of the tarball's contents (only `package.json`, `README.md`, `bin/mittr.js` and `web/*`; no key in the description that could run code at install); tests with a good tarball and with a tarball that has an extra file and one with a `scripts` entry, each rejected

## 2. The smoke test

- [x] 2.1 The smoke script: install the tarball into an empty folder, run `mittr --version` (equals the release version) and `--help`, start `mittr serve` in a temporary folder with a temporary home, check `/` (with the content security policy), `/index.js` and `/index.css`, `/api/events` without the token is 401, stop it with a termination signal and check it exited and nothing listens; verify it passes on Node 22 and on Node 24 on this machine, and fails when the page is missing from the tarball
- [x] 2.2 Run the repository's existing end-to-end tests of the command once against the bundled file instead of the compiled one (a local check with the binary path replaced); verify they pass, or record which differ and why
- [x] 2.3 Verify the real install command on this machine: `npm install -g` of the tarball into a temporary prefix works for the `private` package, `mittr --version` and `mittr serve` run from the installed command, and installing with Node 20 prints the engines warning; if a private package refuses to install, change the publish guard as the design says and record it

## 3. CI and docs

- [x] 3.1 Add the steps to the workflow: build the tarball and run the smoke script on Node 24, then switch to Node 22 and run it again; verify the CI run on the pull request is green on both runs, and that a deliberately broken tarball (a scratch branch that drops the page from the package) turns it red (green run 44044631360 on Node 24 and Node 22: https://github.com/techflowasia/mittr-coder/actions/runs/44044631360; scratch PR #60 closed, branch deleted: run 44045140703 went red at the Pack step with "package/web/index.html is missing from the package", the smoke runs were skipped. Because the package check catches a missing page at pack time, the smoke script's own failure on a page-less tarball was shown locally in 2.1)
- [x] 3.2 README: how to build the tarball, how to install it, the Node requirement, and that it is not published and is attached to the release by hand; `docs/architecture.md` and `docs/phase-5-other-hosts.md` (known limits: it is installable from a file now)
- [x] 3.3 Run `pnpm run check-types`, `pnpm run lint` and `pnpm test` from the repo root and verify all pass; `openspec validate add-mittr-package --strict` and `openspec validate --strict --all`
- [x] 3.4 Live check with the packaged command (the repository's `.env` in a subshell): a real one-shot answer and an answer streamed through `mittr serve`, from the installed command and not from the repository's build
