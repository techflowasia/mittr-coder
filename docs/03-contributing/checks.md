# Checks before a pull request

CI runs locally only; GitHub Actions is not used for CI, including manual dispatch. Run `pnpm install --frozen-lockfile` and `pnpm run ci:local` on macOS or Linux. The extension tests need a display; on headless Linux, use Xvfb (`xvfb-run --auto-servernum pnpm run ci:local`). Also run `node packages/cli/scripts/smoke.js` under Node 22 as well as Node 24. This checks builds, types, lint, tests, OpenSpec, and the CLI package. Record the tested commit, platform, Node version, results and any skipped checks in the PR before merge; absent GitHub checks are not a test result. Live tests need provider keys and stay opt-in (`MITTR_LIVE=1`, see `.env.example`).

Before `pnpm test` or `pnpm run ci:local`, install full Chromium once after dependency installation and again after a Playwright revision change:

```sh
pnpm --filter @mittr/cli exec playwright-core install --no-shell chromium
```

On Linux, add `--with-deps` before `chromium` if system libraries are missing and you are authorized to install them. If using `PLAYWRIGHT_BROWSERS_PATH`, export the same directory for setup and testing. With the matching revision cached, browser tests need only loopback access: they use a fresh profile against `mittr serve` with a fake provider. They never download browsers or fall back to system Chrome.

For a missing revision, rerun installation. For launch errors or early disconnects, check permissions and libraries, then inspect `DEBUG=pw:browser` locally. Compare each launch PID with its exit code and signal; do not post raw logs. Direct local tests allow `MITTR_SKIP_BROWSER=1` with a visible notice. CI and `ci:local` refuse it.

The browser suites run Chromium with Playwright's default, which is without its sandbox. A launch with the sandbox enabled (`chromiumSandbox: true`) was observed to fail on Ubuntu 24.04.5 under its default AppArmor settings, with "Chromium sandboxing failed!" on Node 22.24.0 and 24.24.0, and "No usable sandbox!" in Chromium's log, which was examined on Node 24 only. This comes from that machine's setting, which its owner controls; it is not a defect in the browser suites, and these instructions do not ask you to change it. It was observed on one host, as a normal user; no other distribution or kernel was tested. The "Ubuntu 23.10+" in Chromium's own message is its wording and was not tested. Details: [the verification record](../06-records/linux-x86-64-offline-and-sandbox-8a1d1bb.md).
