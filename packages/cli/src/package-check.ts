import { execFileSync } from 'child_process';

/** The files the installable package may hold, and nothing else. */
export const ALLOWED_FILES = ['package/package.json', 'package/README.md', 'package/bin/mittr.js', 'package/web/index.html', 'package/web/index.js', 'package/web/index.css'];

/** Description keys that could fetch or run something when the package is installed. */
const FORBIDDEN_KEYS = ['scripts', 'dependencies', 'optionalDependencies', 'bundledDependencies', 'bundleDependencies', 'peerDependencies', 'devDependencies', 'workspaces', 'gypfile'];

/**
 * What is wrong with an installable package file, in words; an empty list means it is as it should be: only the
 * allowed files are in it, all of them are, and its description has nothing that could run or fetch at install.
 */
export function inspectTarball(file: string): string[] {
	const problems: string[] = [];
	const listed = execFileSync('tar', ['-tzf', file], { encoding: 'utf8' })
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => l !== '' && !l.endsWith('/'));
	for (const name of listed) {
		if (!ALLOWED_FILES.includes(name)) {
			problems.push(`${name} must not be in the package`);
		}
	}
	for (const name of ALLOWED_FILES) {
		if (!listed.includes(name)) {
			problems.push(`${name} is missing from the package`);
		}
	}
	if (listed.includes('package/package.json')) {
		let description: Record<string, unknown> = {};
		try {
			description = JSON.parse(execFileSync('tar', ['-xzOf', file, 'package/package.json'], { encoding: 'utf8' })) as Record<string, unknown>;
		} catch {
			problems.push('package.json is not valid JSON');
		}
		for (const key of FORBIDDEN_KEYS) {
			if (key in description) {
				problems.push(`package.json has "${key}", which could run or fetch something at install`);
			}
		}
		if (description.name !== 'mittr') {
			problems.push('the package is not named mittr');
		}
		if (description.private !== true) {
			problems.push('the package is not marked private');
		}
	}
	return problems;
}
