import * as assert from 'assert';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { runCli, workspace, type Workspace } from './e2e-rig';

// Real provider, real network. Opt-in: MITTR_LIVE=1 (see .env.example). MITTR_PROVIDER picks the provider
// (default anthropic) and MITTR_MODEL the model. The keys come from the environment, as they do for the command.
const live = process.env.MITTR_LIVE === '1';
const provider = process.env.MITTR_PROVIDER === 'openai-compatible' ? 'openai-compatible' : 'anthropic';
// The repository's live tests keep the Anthropic key in ANTHROPIC_AUTH_TOKEN; the command reads ANTHROPIC_API_KEY.
const sourceVariable = provider === 'anthropic' ? 'ANTHROPIC_AUTH_TOKEN' : 'OPENAI_API_KEY';
const keyVariable = provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY';
const configured = live && !!process.env[sourceVariable] && (provider === 'anthropic' || !!process.env.OPENAI_BASE_URL);

(configured ? suite : suite.skip)(`mittr one shot with a real provider (${provider})`, function () {
	this.timeout(90_000);
	let ws: Workspace;
	setup(() => {
		ws = workspace(0);
		ws.writeConfig({
			provider,
			model: process.env.MITTR_MODEL ?? (provider === 'anthropic' ? 'claude-haiku-5-5' : 'gpt-4o-mini'),
			openaiCompatible: { baseUrl: process.env.OPENAI_BASE_URL ?? '' },
		});
	});
	teardown(() => ws.cleanup());
	const secret = () => process.env[sourceVariable] as string;
	const env = () => ({ [keyVariable]: secret(), ...(process.env.ANTHROPIC_BASE_URL ? { ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL } : {}) });

	test('a real answer comes back on standard output and the command exits 0', async () => {
		const token = `PONG-${crypto.randomBytes(4).toString('hex')}`;
		const run = await runCli(ws, ['-p', `Reply with exactly ${token} and nothing else.`, '--trust'], { env: env(), timeoutMs: 80_000 });
		assert.strictEqual(run.code, 0, `${run.stdout}\n${run.stderr}`);
		assert.ok(run.stdout.includes(token), run.stdout);
		assert.ok(!run.stdout.includes(secret()) && !run.stderr.includes(secret()));
	});

	test('the model reads a file with a tool and answers from it, and the tool line is on standard error', async function () {
		const code = `CODE-${crypto.randomBytes(4).toString('hex')}`;
		fs.writeFileSync(path.join(ws.work, 'notes.txt'), `The release code is ${code}.\n`);
		const run = await runCli(ws, ['-p', 'Read the file notes.txt in this folder with your tools and tell me the release code it contains.', '--trust'], { env: env(), timeoutMs: 80_000 });
		assert.strictEqual(run.code, 0, `${run.stdout}\n${run.stderr}`);
		assert.match(run.stderr, /ok Read notes\.txt - done/);
		assert.ok(run.stdout.includes(code), run.stdout);
	});
});
