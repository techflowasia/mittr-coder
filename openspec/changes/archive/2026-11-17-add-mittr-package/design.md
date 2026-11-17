## Context

See proposal.md - Why. Facts checked when this was written: the compiled command is `packages/cli/dist/bin.js` (with a shebang); esbuild 0.28 is already a dev dependency of the extension; a spike bundle of the compiled command was one file of about 500 KB, ran `--version` and `--help`, and printed the right version because esbuild inlines `package.json`; the server finds the web page as `__dirname/../web` (relative to its own file), the page is 380 KB (`packages/server/web`, built by `pnpm run build:ui`); the command has no dependencies that cannot be bundled (`hono` and `@hono/node-server` are plain JavaScript); `@hono/node-server` declares Node 20 or newer; the repository's CI runs Node 24 only; Node 22 and 24 are available on the developer's machine for a local check; the extension is released as a `.vsix` attached to a GitHub release, by hand.

## Goals / Non-Goals

**Goals**
- One file to hand out, installable with `npm`, with nothing to build or fetch.
- A package that cannot run code at install time.
- A claim about Node versions that CI actually tests.

**Non-Goals**
- Anything in the proposal's out-of-scope list.

## Decisions

### D1. Bundle with esbuild
One file for the command, made by esbuild from the compiled entry (`format: cjs`, `platform: node`, `target: node22`), with no runtime dependencies. Alternatives: ship the `dist` folders and a copied `node_modules` (hundreds of files, and the pnpm links do not survive being packed); `npm pack` each workspace package and install them together (five tarballs, version coordination, and all are private). Chosen: one bundle; esbuild is already trusted in this repository and is added as a dev dependency of the CLI package so the script does not reach into the extension's folder.

### D2. Layout and how the page is found
The package holds `bin/mittr.js`, `web/index.html`, `web/index.js`, `web/index.css`, `package.json` and a readme. The bundled server code finds the page as `__dirname/../web`, which is `web/` next to `bin/`, exactly the relation it has in the repository's build (`packages/server/dist` to `packages/server/web`), so no server change is needed. The pack script fails with a clear message if the web page has not been built, instead of making a package that cannot serve it. Alternative: embed the page in the bundle as strings (a second asset pipeline and a larger bundle for no gain).

### D3. Name, version and where the version lives
The package is named `mittr` (the command), and is marked `"private": true` so that it cannot be published by accident (a private package can still be packed and installed from a file). Its version is the extension's: `packages/cli/package.json` carries the same version as `apps/extension/package.json`, and a test in the CLI package fails when they differ, so a release bump changes both and the tarball and the `.vsix` always match. Alternative: a version of its own (two numbers to keep in step for one release). The bundle prints the CLI package's version because esbuild inlines it, which the check keeps equal.

### D4. Supported Node versions
`engines.node` is `>=22`. Node 22 and 24 are tested in CI. Node 20 is not claimed even though the server library allows it, because nothing tests it and it reaches end of life in 2026. Alternative: claim what the dependencies allow (Node 20), which would be an untested promise. The package manager warns on a Node older than the minimum (npm does so for `engines` unless engine-strict is on), which is what the spec asks.

### D5. No dependencies, no scripts, nothing else
The packed `package.json` is written by the pack script from a template (name, version, description, bin, engines, `private`, `files`), with no `dependencies`, no `scripts`, no `postinstall`. A check lists the tarball and fails on any file outside `package.json`, `README.md`, `bin/mittr.js` and `web/*`, and on any key in the description that could run code at install (`scripts`, `dependencies`, `optionalDependencies`, `bundledDependencies`, `peerDependencies`). The license field is `UNLICENSED` until the owner decides on a license (npm warns without one).

### D6. The check in CI
After the tests, the workflow builds the tarball once and runs a smoke script that installs it into an empty folder with `npm install` (offline-capable, since there are no dependencies), then runs the installed command: version, help, and `mittr serve` in a temporary folder with a temporary home (the page and `index.js` served with the content security policy, `/api/events` refused with 401 without the token, a clean stop on termination, and no leftover process). The workflow then switches the Node version to 22 and runs the same script again against the same tarball. The script uses only Node and npm, so it runs on either version. Alternative: a job per Node version (each repeats the install and build, and minutes are billed per job). Chosen: one job, two runs.

### D7. Order of the build
`pnpm run build:libs` and `pnpm run build:ui` already run before the tests in CI, and the CLI's compiled output and the page both exist then. The pack script uses them (it does not rebuild), and a root script runs the pieces in the right order for a developer: build the libraries, build the page, bundle, pack. Alternative: have the pack script build everything itself (hides the order and doubles the time in CI).

### D8. The release step stays manual
CI builds and tests the tarball but never uploads it; it is read-only. The owner (or the assistant on request) builds it locally at release time and attaches it to the release, like the `.vsix`. Alternative: a release workflow with write access (a new trust boundary, and tags are outward-facing).

## Risks / Trade-offs

- [Bundling could change behavior, for example a dynamic require or a path built from `__dirname`] -> the smoke script runs the packed command, and the existing end-to-end tests are also run once against the bundled file (a local task), not only the compiled one.
- [The package gets out of date relative to the extension] -> the version check, and CI builds it on every change.
- [Node 22 differs from Node 24 in a way the unit tests do not show] -> the smoke script runs the installed command on both; the unit tests still run on 24 only (a matrix of the whole suite is not done).
- [`npm install -g` of a private package could refuse] -> a task verifies the exact install command on this machine; if it refuses the package is not marked private and the publish guard is a different one (`publishConfig` pointing nowhere).
- [esbuild is a native binary dev dependency] -> it is already used by the extension build, so no new kind of dependency.

## Open Questions

- None that change the specs or the tasks. The owner's decisions on a license, a registry and a scope are outside this change.
