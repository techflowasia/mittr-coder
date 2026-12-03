import { defineConfig } from '@vscode/test-cli';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Tests may update workspace/user settings: never reuse a developer's workspace
// or an earlier test profile. Keep the directories for failure investigation.
const isolated = mkdtempSync(join(tmpdir(), 'mittr-extension-test-'));
const workspace = join(isolated, 'workspace');
mkdirSync(workspace);

export default defineConfig({
	files: 'out/test/**/*.test.js',
	workspaceFolder: workspace,
	launchArgs: [
		`--user-data-dir=${join(isolated, 'profile')}`,
		`--extensions-dir=${join(isolated, 'extensions')}`,
		'--disable-workspace-trust',
	],
});
