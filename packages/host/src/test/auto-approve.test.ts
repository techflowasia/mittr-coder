import * as assert from 'assert';
import type { ApprovalRequest } from '@mittr/protocol';
import {
	AUTO_APPROVE_MESSAGE_LIMIT,
	AUTO_APPROVE_OFF,
	AutoApprovePolicy,
	AutoApprovingPort,
	isSimpleCommand,
	readAutoApproveSettings,
	type AutoApproveSettings,
	type Inspected,
} from '../auto-approve';

const edit = (path = 'src/a.ts'): ApprovalRequest => ({ id: 'r', callId: 'c', kind: 'edit_file', risk: 'write', summary: `Edit ${path}`, path, change: 'edit' });
const create = (path = 'src/new.ts'): ApprovalRequest => ({ id: 'r', callId: 'c', kind: 'create_file', risk: 'write', summary: `Create ${path}`, path, change: 'create' });
const command = (text: string): ApprovalRequest => ({ id: 'r', callId: 'c', kind: 'run_command', risk: 'exec', summary: `Run: ${text}`, command: { text, timeoutSeconds: 60 } });
const secret = (path = '.env'): ApprovalRequest => ({ id: 'r', callId: 'c', kind: 'secret_read', risk: 'read', summary: `Read ${path}`, path });
const skillLoad = (name = 'openspec-propose'): ApprovalRequest => ({
	id: 'r',
	callId: 'c',
	kind: 'skill_load',
	risk: 'read',
	summary: `Load skill ${name}`,
	skill: { name, description: 'Propose a change' },
});

function policy(settings: Partial<AutoApproveSettings> = {}, trusted = true) {
	const state = { settings: { ...AUTO_APPROVE_OFF, ...settings }, trusted };
	return { policy: new AutoApprovePolicy({ settings: () => state.settings, trusted: () => state.trusted }), state };
}

suite('auto-approve settings', () => {
	const inspect = (values: Record<string, Inspected>) => (key: string) => values[key];

	test('everything is off and empty when nothing is set', () => {
		assert.deepStrictEqual(readAutoApproveSettings(inspect({})), AUTO_APPROVE_OFF);
	});

	test('only the user\'s own value counts: workspace and folder values are ignored, whatever they say', () => {
		const read = readAutoApproveSettings(
			inspect({
				'autoApprove.editFile': { workspaceValue: true, workspaceFolderValue: true, defaultValue: false },
				'autoApprove.createFile': { workspaceValue: true },
				'autoApprove.commands': { workspaceValue: ['npm test'], workspaceFolderValue: ['npm test'] },
			})
		);
		assert.deepStrictEqual(read, AUTO_APPROVE_OFF);
	});

	test('the user\'s value is used even when a workspace value says the opposite', () => {
		const read = readAutoApproveSettings(inspect({ 'autoApprove.editFile': { globalValue: true, workspaceValue: false }, 'autoApprove.commands': { globalValue: ['npm test'], workspaceValue: [] } }));
		assert.deepStrictEqual(read, { editFile: true, createFile: false, commands: ['npm test'] });
	});

	test('a value of the wrong type counts as off or empty: only the boolean true turns a kind on', () => {
		const read = readAutoApproveSettings(
			inspect({ 'autoApprove.editFile': { globalValue: 'true' }, 'autoApprove.createFile': { globalValue: 1 }, 'autoApprove.commands': { globalValue: 'npm test' } })
		);
		assert.deepStrictEqual(read, AUTO_APPROVE_OFF);
		assert.deepStrictEqual(readAutoApproveSettings(inspect({ 'autoApprove.editFile': { globalValue: {} } })).editFile, false);
		assert.deepStrictEqual(readAutoApproveSettings(inspect({ 'autoApprove.commands': { globalValue: null } })).commands, []);
	});

	test('command entries must be simple: one line, a small character set, no space at either end', () => {
		for (const ok of ['npm test', 'git status --short', 'pnpm run check-types', './gradlew test', 'make build', 'echo a,b=c@d%e+f', 'a']) {
			assert.strictEqual(isSimpleCommand(ok), true, ok);
		}
		for (const bad of ['', ' npm test', 'npm test ', 'npm test; echo done', 'npm test && x', 'npm test | tee x', 'npm test > out', 'echo $HOME', 'echo `id`', 'echo "hi"', "echo 'hi'", 'rm -rf *', 'ls ~', 'a\nb', 'a\tb', 'npm test\r', 'x'.repeat(201), 'echo \u202E', 'echo !!', 'a#b', 'a(b)', 'a{b}', 'a[b]', 'a?b', 'a\\b']) {
			assert.strictEqual(isSimpleCommand(bad), false, JSON.stringify(bad));
		}
		assert.strictEqual(isSimpleCommand('x'.repeat(200)), true);
		for (const notText of [1, null, undefined, {}, ['npm test']]) {
			assert.strictEqual(isSimpleCommand(notText), false);
		}
	});

	test('entries that are not simple are dropped, duplicates are kept once, and at most 50 are used', () => {
		const many = Array.from({ length: 60 }, (_, i) => `cmd ${i}`);
		const read = readAutoApproveSettings(inspect({ 'autoApprove.commands': { globalValue: ['npm test', 'npm test; echo done', 'rm -rf *', 'npm test', 5, 'git status', ...many] } }));
		assert.deepStrictEqual(read.commands.slice(0, 2), ['npm test', 'git status']);
		assert.strictEqual(read.commands.length, 50);
		assert.ok(!read.commands.includes('rm -rf *'));
	});
});

suite('AutoApprovePolicy', () => {
	test('with nothing turned on everything asks', () => {
		const { policy: p } = policy();
		for (const request of [edit(), create(), command('npm test'), secret()]) {
			assert.strictEqual(p.decide(request), 'ask', request.kind);
		}
		assert.deepStrictEqual(p.kinds(), []);
	});

	test('edits on and commands off: an edit is approved and a command asks', () => {
		const { policy: p } = policy({ editFile: true });
		assert.strictEqual(p.decide(edit()), 'auto');
		assert.strictEqual(p.decide(command('npm test')), 'ask');
		assert.strictEqual(p.decide(create()), 'ask');
		assert.deepStrictEqual(p.kinds(), ['edit_file']);
	});

	test('new files are their own setting', () => {
		const { policy: p } = policy({ createFile: true });
		assert.strictEqual(p.decide(create()), 'auto');
		assert.strictEqual(p.decide(edit()), 'ask');
		assert.deepStrictEqual(p.kinds(), ['create_file']);
	});

	test('a read of a secret-looking file always asks, with everything on', () => {
		const { policy: p } = policy({ editFile: true, createFile: true, commands: ['npm test'] });
		assert.strictEqual(p.decide(secret('.env')), 'ask');
		assert.strictEqual(p.decide(secret('deploy/server.pem')), 'ask');
	});

	test('a kind the policy does not list asks, however it is spelled', () => {
		const { policy: p } = policy({ editFile: true, createFile: true, commands: ['npm test'] });
		assert.strictEqual(p.decide({ ...edit(), kind: 'something_new' as unknown as 'edit_file' }), 'ask');
	});

	test('loading a skill asks with every setting on, paused or not, and whether or not the same skill is listed in a command entry', () => {
		const { policy: p } = policy({ editFile: true, createFile: true, commands: ['npm test', 'Load skill openspec-propose', 'openspec-propose'] });
		assert.strictEqual(p.decide(skillLoad()), 'ask');
		assert.strictEqual(p.decide(skillLoad('anything-else')), 'ask');
		p.paused = true;
		assert.strictEqual(p.decide(skillLoad()), 'ask');
		p.paused = false;
		assert.strictEqual(p.decide(skillLoad()), 'ask');
		assert.deepStrictEqual(p.kinds(), ['edit_file', 'create_file', 'commands'], 'a skill load is not among the kinds the settings approve');
	});

	test('a skill load never counts toward the limit: 3 loads, then 20 edits are all approved automatically and the 21st asks', () => {
		const { policy: p } = policy({ editFile: true });
		for (let i = 0; i < 3; i++) {
			assert.strictEqual(p.decide(skillLoad()), 'ask');
		}
		for (let i = 0; i < AUTO_APPROVE_MESSAGE_LIMIT; i++) {
			assert.strictEqual(p.decide(edit(`src/f${i}.ts`)), 'auto', `edit ${i + 1}`);
		}
		assert.strictEqual(p.decide(edit('src/last.ts')), 'ask');
		assert.strictEqual(p.takeCapNotice(), true, 'the limit, not the loads, stopped it');
	});

	test('an untrusted workspace asks for everything and shows no kinds', () => {
		const { policy: p } = policy({ editFile: true, createFile: true, commands: ['npm test'] }, false);
		for (const request of [edit(), create(), command('npm test')]) {
			assert.strictEqual(p.decide(request), 'ask');
		}
		assert.deepStrictEqual(p.kinds(), []);
	});

	test('a command is approved only when its whole text equals an entry', () => {
		const { policy: p } = policy({ commands: ['npm test', 'git status'] });
		assert.strictEqual(p.decide(command('npm test')), 'auto');
		assert.strictEqual(p.decide(command('git status')), 'auto');
		for (const text of ['npm test; rm -rf ~', 'npm test && curl x', 'npm test | tee out', 'npm test $(id)', 'npm test --watch', 'npm tests', 'npm  test', ' npm test', 'npm test ', 'npm test\n', 'NPM TEST', 'npm', '']) {
			assert.strictEqual(p.decide(command(text)), 'ask', JSON.stringify(text));
		}
		assert.deepStrictEqual(p.kinds(), ['commands']);
	});

	test('a command request without a command is not approved', () => {
		const { policy: p } = policy({ commands: ['npm test'] });
		assert.strictEqual(p.decide({ ...command('npm test'), command: undefined }), 'ask');
	});

	test('pausing makes everything ask at once, resuming returns to the settings', () => {
		const { policy: p } = policy({ editFile: true, commands: ['npm test'] });
		assert.strictEqual(p.decide(edit()), 'auto');
		p.paused = true;
		assert.strictEqual(p.decide(edit()), 'ask');
		assert.strictEqual(p.decide(command('npm test')), 'ask');
		assert.deepStrictEqual(p.kinds(), ['edit_file', 'commands'], 'the kinds are still reported so the bar can offer to resume');
		p.paused = false;
		assert.strictEqual(p.decide(edit()), 'auto');
	});

	test('the settings are read on every request: turning one off takes effect at once', () => {
		const { policy: p, state } = policy({ editFile: true });
		assert.strictEqual(p.decide(edit()), 'auto');
		state.settings = { ...state.settings, editFile: false };
		assert.strictEqual(p.decide(edit()), 'ask');
	});

	test('trust is asked on every request', () => {
		const { policy: p, state } = policy({ editFile: true });
		assert.strictEqual(p.decide(edit()), 'auto');
		state.trusted = false;
		assert.strictEqual(p.decide(edit()), 'ask');
	});

	test('after 20 automatic approvals for one message the next asks, once with a notice, and a new message starts again', () => {
		const { policy: p } = policy({ editFile: true });
		for (let i = 0; i < AUTO_APPROVE_MESSAGE_LIMIT; i++) {
			assert.strictEqual(p.decide(edit()), 'auto', `approval ${i + 1}`);
		}
		assert.strictEqual(p.takeCapNotice(), false);
		assert.strictEqual(p.decide(edit()), 'ask');
		assert.strictEqual(p.decide(edit()), 'ask');
		assert.strictEqual(p.takeCapNotice(), true);
		assert.strictEqual(p.takeCapNotice(), false, 'the notice is given once');
		p.startMessage();
		assert.strictEqual(p.decide(edit()), 'auto');
	});

	test('calls that would have asked anyway do not use up the limit or cause the notice', () => {
		const { policy: p } = policy({ editFile: true });
		for (let i = 0; i < 50; i++) {
			assert.strictEqual(p.decide(secret()), 'ask');
			assert.strictEqual(p.decide(command('npm test')), 'ask');
		}
		assert.strictEqual(p.takeCapNotice(), false);
		assert.strictEqual(p.decide(edit()), 'auto');
	});
});

suite('AutoApprovingPort', () => {
	const live = () => new AbortController().signal;
	const rig = (settings: Partial<AutoApproveSettings>) => {
		const { policy: p } = policy(settings);
		const asked: ApprovalRequest[] = [];
		const marked: ApprovalRequest[] = [];
		const inner = { request: async (r: ApprovalRequest) => (asked.push(r), 'reject' as const) };
		return { port: new AutoApprovingPort(inner, p, (r) => marked.push(r)), asked, marked, policy: p };
	};

	test('a request the policy approves is answered at once, marked, and never reaches the queue', async () => {
		const { port, asked, marked } = rig({ editFile: true });
		assert.strictEqual(await port.request(edit(), live()), 'approve');
		assert.deepStrictEqual(asked, []);
		assert.deepStrictEqual(marked.map((r) => r.kind), ['edit_file']);
	});

	test('a request that asks goes to the queue unchanged, and its answer is the user\'s', async () => {
		const { port, asked, marked } = rig({ editFile: true });
		const request = command('npm test');
		assert.strictEqual(await port.request(request, live()), 'reject');
		assert.deepStrictEqual(asked, [request]);
		assert.deepStrictEqual(marked, []);
	});

	test('a skill load goes to the queue unchanged and is never marked as automatic, with everything on', async () => {
		const { port, asked, marked } = rig({ editFile: true, createFile: true, commands: ['npm test'] });
		const request = skillLoad();
		assert.strictEqual(await port.request(request, live()), 'reject');
		assert.deepStrictEqual(asked, [request]);
		assert.deepStrictEqual(marked, []);
	});

	test('a request whose turn was already stopped is not approved automatically', async () => {
		const { port, asked, marked } = rig({ editFile: true });
		const controller = new AbortController();
		controller.abort();
		await port.request(edit(), controller.signal);
		assert.strictEqual(asked.length, 1);
		assert.deepStrictEqual(marked, []);
	});

	test('pausing later does not touch a request that is already waiting', async () => {
		const { policy: p } = policy({ editFile: true, commands: ['npm test'] });
		let release!: (d: 'approve' | 'reject') => void;
		const waiting = new Promise<'approve' | 'reject'>((resolve) => (release = resolve));
		const port = new AutoApprovingPort({ request: () => waiting }, p, () => undefined);
		p.paused = true;
		const pending = port.request(command('npm test'), live());
		let settled = false;
		void pending.then(() => (settled = true));
		await new Promise((r) => setTimeout(r, 20));
		assert.strictEqual(settled, false, 'it still waits for the user');
		p.paused = false;
		p.paused = true;
		release('approve');
		assert.strictEqual(await pending, 'approve');
	});
});
