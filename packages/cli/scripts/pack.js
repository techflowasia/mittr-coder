#!/usr/bin/env node
// Packs the `mittr` command into one installable file: the command as a single bundled file, the web page, and a
// package description with no dependencies and no install scripts. Usage (from packages/cli, after the libraries
// and the web page are built): node scripts/pack.js
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const pack = path.join(root, 'pack');
const webSource = path.resolve(root, '..', 'server', 'web');
const entry = path.join(root, 'dist', 'bin.js');
const fail = (message) => {
	console.error(`pack: ${message}`);
	process.exit(1);
};

if (!fs.existsSync(entry)) {
	fail('the command is not built (run pnpm run build:libs first).');
}
for (const name of ['index.html', 'index.js', 'index.css']) {
	if (!fs.existsSync(path.join(webSource, name))) {
		fail(`the web page is not built: ${path.join(webSource, name)} is missing (run pnpm run build:ui first).`);
	}
}
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;

fs.rmSync(pack, { recursive: true, force: true });
fs.mkdirSync(path.join(pack, 'bin'), { recursive: true });
fs.mkdirSync(path.join(pack, 'web'));

esbuild.buildSync({
	entryPoints: [entry],
	bundle: true,
	platform: 'node',
	format: 'cjs',
	target: 'node22',
	outfile: path.join(pack, 'bin', 'mittr.js'),
	legalComments: 'none',
	logLevel: 'warning',
});
fs.chmodSync(path.join(pack, 'bin', 'mittr.js'), 0o755);
for (const name of ['index.html', 'index.js', 'index.css']) {
	fs.copyFileSync(path.join(webSource, name), path.join(pack, 'web', name));
}

const description = {
	name: 'mittr',
	version,
	description: 'Mittr Coder in a terminal and in a browser tab: the same assistant as the editor extension. Not published.',
	bin: { mittr: 'bin/mittr.js' },
	engines: { node: '>=22' },
	files: ['bin', 'web', 'README.md'],
	private: true,
	license: 'UNLICENSED',
};
fs.writeFileSync(path.join(pack, 'package.json'), `${JSON.stringify(description, null, 2)}\n`);
fs.writeFileSync(
	path.join(pack, 'README.md'),
	`# mittr ${version}

Mittr Coder in a terminal (\`mittr\`) and in a browser tab (\`mittr serve\`). Needs Node 22 or newer, macOS or Linux.

\`\`\`sh
npm install -g ./mittr-${version}.tgz
export ANTHROPIC_API_KEY=...     # keys come from the environment only
mittr                            # an interactive session in the current folder
mittr serve                      # a local server; open the address it prints
\`\`\`

Settings are read from \`~/.config/mittr/config.json\`. \`mittr serve\` listens on this computer only; the token in the address it prints is a secret, so do not share it. Run \`mittr --help\` for the options. This package is not published.
`
);

const out = execFileSync('npm', ['pack', '--pack-destination', root, '--silent'], { cwd: pack, encoding: 'utf8' }).trim();
const tarball = path.join(root, out.split('\n').pop());
const { inspectTarball } = require(path.join(root, 'dist', 'package-check.js'));
const problems = inspectTarball(tarball);
if (problems.length > 0) {
	fs.rmSync(tarball, { force: true });
	fail(`the package is not as it should be:\n- ${problems.join('\n- ')}`);
}
console.log(`pack: ${tarball} (${(fs.statSync(tarball).size / 1024).toFixed(0)} KB)`);
