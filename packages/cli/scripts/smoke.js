#!/usr/bin/env node
// Installs the packed `mittr` into an empty folder and runs the installed command with the Node that runs this
// script: version, help, and `mittr serve` (the page and files served, the API refused without the token, a clean
// stop). Uses only Node and npm. Usage: node scripts/smoke.js [path/to/mittr-X.Y.Z.tgz]
'use strict';
const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const tarball = path.resolve(process.argv[2] ?? path.join(root, `mittr-${version}.tgz`));
const failures = [];
const check = (ok, what) => {
	console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
	if (!ok) {
		failures.push(what);
	}
};

async function main() {
	console.log(`smoke: Node ${process.version}, ${tarball}`);
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-smoke-')));
	let child;
	try {
		const prefix = path.join(tmp, 'install');
		fs.mkdirSync(prefix);
		execFileSync('npm', ['install', '--prefix', prefix, '--no-audit', '--no-fund', '--loglevel=error', tarball], { stdio: 'inherit' });
		const installed = path.join(prefix, 'node_modules', 'mittr');
		const bin = path.join(installed, 'bin', 'mittr.js');
		check(fs.existsSync(bin), 'the command is installed');
		check(fs.existsSync(path.join(prefix, 'node_modules', '.bin', 'mittr')), 'the mittr command is on the bin path');
		check(fs.readdirSync(path.join(prefix, 'node_modules')).filter((n) => n !== '.bin' && n !== '.package-lock.json').join() === 'mittr', 'nothing else was installed with it');
		const run = (args) => execFileSync(process.execPath, [bin, ...args], { encoding: 'utf8', env: { PATH: process.env.PATH } });
		check(run(['--version']).trim() === `mittr ${version}`, `--version prints mittr ${version}`);
		check(/Usage:\n {2}mittr/.test(run(['--help'])), '--help prints the usage');

		const work = path.join(tmp, 'work');
		const home = path.join(tmp, 'home');
		for (const dir of [work, home, path.join(tmp, 'cfg'), path.join(tmp, 'state')]) {
			fs.mkdirSync(dir, { recursive: true });
		}
		child = spawn(process.execPath, [bin, 'serve', '--trust'], {
			cwd: work,
			env: { PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: path.join(tmp, 'cfg'), XDG_STATE_HOME: path.join(tmp, 'state') },
			stdio: ['pipe', 'pipe', 'pipe'],
		});
		let out = '';
		child.stdout.on('data', (d) => (out += d));
		const exited = new Promise((resolve) => child.on('close', (code, signal) => resolve({ code, signal })));
		const end = Date.now() + 15_000;
		while (!out.includes('\n') && Date.now() < end) {
			await new Promise((r) => setTimeout(r, 50));
		}
		const url = new URL(out.trim());
		const base = `${url.protocol}//${url.host}`;
		check(url.hash.startsWith('#token='), 'serve prints an address with the token in its fragment');

		const page = await fetch(`${base}/`);
		const html = await page.text();
		check(page.status === 200 && /src="\/index\.js"/.test(html), 'the page is served');
		check(/script-src 'self'/.test(page.headers.get('content-security-policy') ?? ''), 'the page carries the content security policy');
		check(!html.includes(url.hash.slice(7)), 'the page does not hold the token');
		const script = await fetch(`${base}/index.js`);
		check(script.status === 200 && /javascript/.test(script.headers.get('content-type') ?? ''), 'index.js is served');
		check((await fetch(`${base}/index.css`)).status === 200, 'index.css is served');
		check((await fetch(`${base}/api/events`)).status === 401, 'the API refuses a call without the token');
		check((await fetch(`${base}/api/events`, { headers: { Authorization: `Bearer ${url.hash.slice(7)}` } })).status === 200, 'the API accepts the token');

		child.kill('SIGTERM');
		const result = await Promise.race([exited, new Promise((r) => setTimeout(() => r('timeout'), 10_000))]);
		check(result !== 'timeout' && result.code === 0, 'serve stops cleanly on a termination signal');
		const listening = await new Promise((resolve) => {
			const socket = net.connect({ host: '127.0.0.1', port: Number(url.port) });
			socket.once('connect', () => (socket.destroy(), resolve(true)));
			socket.once('error', () => resolve(false));
		});
		check(listening === false, 'nothing listens after it stopped');
	} catch (error) {
		check(false, `the smoke test could not finish: ${error instanceof Error ? error.message : String(error)}`);
	} finally {
		child?.kill('SIGKILL');
		fs.rmSync(tmp, { recursive: true, force: true });
	}
	if (failures.length > 0) {
		console.error(`smoke: ${failures.length} check(s) failed`);
		process.exit(1);
	}
	console.log('smoke: all checks passed');
}
main();
