const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const manifest = JSON.parse(read('apps/extension/package.json'));

test('distribution preserves identity, audited baseline and packaging metadata', () => {
  assert.equal(manifest.publisher, 'techflowasia');
  assert.equal(manifest.name, 'mittr-coder');
  assert.equal(manifest.engines.vscode, '^1.107.0');
  assert.equal(manifest.devDependencies['@types/vscode'], '1.107.0');
  assert.equal(manifest.license, 'MIT');
  assert.match(read('apps/extension/LICENSE'), /^MIT License/);
  assert.equal(read('apps/extension/LICENSE'), read('LICENSE'));
  assert.match(manifest.repository.url, /^https:\/\/github\.com\//);
  assert.match(manifest.homepage, /^https:\/\//);
  assert.match(manifest.bugs.url, /\/issues$/);
  assert.ok(manifest.keywords.length);
  assert.equal(manifest.main, './dist/extension.js');
  assert.equal(manifest.contributes.viewsContainers.secondarySidebar, undefined);
  assert.equal(manifest.contributes.viewsContainers.activitybar[0].id, 'mittr');
  assert.ok(manifest.activationEvents.includes('onUri'));
  assert.ok(manifest.activationEvents.includes('onStartupFinished'));
});

test('release tooling is exact, development-only and outside runtime imports', () => {
  assert.equal(manifest.devDependencies.ovsx, '1.4.0');
  assert.equal(manifest.dependencies.ovsx, undefined);
  assert.match(read('pnpm-lock.yaml'), /ovsx:\s+specifier: 1\.4\.0/);
  assert.match(read('apps/extension/.vscodeignore'), /^node_modules\/\*\*$/m);
  for (const file of fs.readdirSync(path.join(root, 'apps/extension/src'))) {
    if (file.endsWith('.ts')) {
      assert.doesNotMatch(read(`apps/extension/src/${file}`), /(?:from\s*|require\s*\()['"]ovsx/);
    }
  }
  assert.equal(manifest.scripts['vscode:prepublish'], 'pnpm run package');
  for (const script of Object.values(manifest.scripts)) {
    assert.doesNotMatch(script, /ovsx\s+publish|vsce\s+publish/);
  }
});

test('editor tests isolate profiles, extensions and the writable workspace', () => {
  const config = read('apps/extension/.vscode-test.mjs');
  assert.match(config, /mkdtempSync/);
  assert.match(config, /workspaceFolder: workspace/);
  assert.match(config, /--user-data-dir=/);
  assert.match(config, /--extensions-dir=/);
  assert.doesNotMatch(config, /workspaceFolder: ['"]\.['"]/);
});

test('release workflow is manual-only and cannot clobber an existing release', () => {
  const workflow = read('.github/workflows/release.yml');
  const events = workflow.split(/^on:\s*$/m)[1].split(/^permissions:/m)[0];
  assert.match(events, /^  workflow_dispatch:\s*$/m);
  assert.doesNotMatch(events, /^  (?:push|pull_request|workflow_run|schedule):/m);
  assert.doesNotMatch(workflow, /--clobber|ovsx|OVSX_PAT/);
  assert.match(workflow, /Outside the supported local procedure/);
});

test('public compatibility records live once in docs and both READMEs link to them', () => {
  // The per-version records moved out of the READMEs into docs/06-records/install-history.md (single source).
  const record = read('docs/06-records/install-history.md');
  assert.match(record, /https:\/\/open-vsx\.org\/extension\/techflowasia\/mittr-coder/);
  assert.match(record, /v0\.11\.7 is published/);
  assert.match(record, /ef978ff0016f42219c2b363a45a56720fa80f128268b0250a7b10c2f3eed666c/);
  assert.doesNotMatch(record, /pending publication and exact-version verification/);
  assert.match(record, /code --install-extension techflowasia\.mittr-coder/);
  assert.match(record, /Not confirmed from official public sources for this version/);
  assert.match(record, /insufficient public evidence, not a demonstrated installation failure/);
  assert.match(record, /Registry availability, engine eligibility, tested support and backend callback allowlisting are independent/);
  assert.match(record, /publish-extension-open-vsx\.md/);
  assert.match(read('apps/extension/README.md'), /06-records\/install-history\.md/);
  assert.match(read('README.md'), /github\.com\/techflowasia\/mittr-coder\/releases\/tag\/v0\.13\.1/);
});

test('release guidance keeps credentials and public operations explicitly gated', () => {
  const doc = read('docs/04-release/releasing.md');
  for (const text of ['--assignee @me', '--registryUrl https://open-vsx.org', 'OVSX_PAT',
    'VSCE_PAT', 'one command', 'Namespace Access', 'Publisher Agreement',
    'SHA-256', 'metadata-provided', 'initial sign-in', 'origin/develop']) {
    assert.ok(doc.includes(text), text);
  }
  assert.match(doc, /private secret-input/);
  assert.match(doc, /network errors, authorization errors and timeouts do not/);
  assert.doesNotMatch(doc, /pbpaste|npx ovsx|--skip-duplicate/);
});
