import { defineConfig } from '@vscode/test-cli';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Tests may update workspace/user settings: never reuse a developer's workspace
// or an earlier test profile. Keep the directories for failure investigation.
const isolated = mkdtempSync(join(tmpdir(), 'mittr-extension-test-'));
const workspace = join(isolated, 'workspace');
mkdirSync(workspace);

// VS Code's built-in chat opens with the window, and its input is a code editor that can keep reporting the focus
// after another editor took it. Commands such as `undo` then go to that input (issue #265).
const userSettings = join(isolated, 'profile', 'User');
mkdirSync(userSettings, { recursive: true });
writeFileSync(join(userSettings, 'settings.json'), JSON.stringify({ 'chat.disableAIFeatures': true }));

export default defineConfig({
	files: 'out/test/**/*.test.js',
	workspaceFolder: workspace,
	launchArgs: [
		`--user-data-dir=${join(isolated, 'profile')}`,
		`--extensions-dir=${join(isolated, 'extensions')}`,
		'--disable-workspace-trust',
	],
});
