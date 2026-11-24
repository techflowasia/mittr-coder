import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath) throw new Error('GITHUB_EVENT_PATH is required');
const event = JSON.parse(fs.readFileSync(eventPath, 'utf8'));
const pr = event.pull_request;
if (!pr) throw new Error('This check only applies to pull requests');

const headRef = pr.head?.ref ?? '';
const baseRef = pr.base?.ref ?? '';
const match = /^release\/v(\d+\.\d+\.\d+)$/.exec(headRef);
if (baseRef !== 'develop' || !match) {
  console.log('Not a release PR to develop; release-specific checks are skipped.');
  process.exit(0);
}

const version = match[1];
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8')).version;
const errors = [];
for (const file of ['apps/extension/package.json', 'packages/cli/package.json']) {
  const actual = read(file);
  if (actual !== version) errors.push(`${file} is ${actual}, expected ${version} from branch ${headRef}`);
}

const changelog = fs.readFileSync('apps/extension/CHANGELOG.md', 'utf8');
if (!new RegExp(`^## \\[${version.replaceAll('.', '\\.')}\\] - \\d{4}-\\d{2}-\\d{2}$`, 'm').test(changelog)) {
  errors.push(`apps/extension/CHANGELOG.md must contain a dated heading for ${version}`);
}

const changed = execFileSync('git', ['diff', '--name-only', `${pr.base.sha}...${pr.head.sha}`], { encoding: 'utf8' }).trim().split('\n');
for (const file of ['apps/extension/package.json', 'packages/cli/package.json', 'apps/extension/CHANGELOG.md']) {
  if (!changed.includes(file)) errors.push(`Release PR must change ${file}`);
}
if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}
console.log(`Release PR v${version} has matching package versions and changelog.`);
