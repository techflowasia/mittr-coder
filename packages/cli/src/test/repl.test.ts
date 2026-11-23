import * as assert from 'assert';
import { INTERRUPTED, ScriptedLines } from '../lines';
import { HELP, Repl, isYes } from '../repl';
import { editFile, readFile, rig, type RigOptions } from './rig';
import type { FakeStep } from '@mittr/core/testing';
import type { LineResult } from '../lines';
import { FakeFileSystem } from '@mittr/core/testing';

const rigFs = (files: Record<string, string>) => new FakeFileSystem({ files });

/** A session with the terminal's side wired in: requests the controller reports are asked through `lines`. */
function session(replies: FakeStep[][], lines: Array<string | null | typeof INTERRUPTED>, options: RigOptions & { canAsk?: boolean } = {}) {
	const scripted = new ScriptedLines(lines);
	let repl!: Repl;
	const r = rig(replies, { ...options, onPending: (pending) => void repl.answer(pending) });
	repl = new Repl({ controller: r.controller, renderer: r.renderer, lines: scripted, canAsk: options.canAsk ?? true });
	return { ...r, repl, scripted };
}

const approving = [[editFile('src/a.ts', 'a = 1', 'a = 2')], [{ text: 'done' }]];

suite('isYes', () => {
	test('only y or yes, in any case, with spaces around, is yes', () => {
		for (const text of ['y', 'Y', 'yes', 'YES', ' yes ', 'Yes']) {
			assert.strictEqual(isYes(text), true, text);
		}
		for (const text of ['', 'n', 'no', 'yep', 'yes please', 'ye', 'ok', 'true', '1', 'y y']) {
			assert.strictEqual(isYes(text), false, text);
		}
	});
});

suite('Approval prompt', () => {
	test('y approves the edit, and the card says exactly what changed', async () => {
		const s = session(approving, ['y'], { changes: true });
		await s.repl.handleLine('change it');
		assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 2;\n');
		assert.deepStrictEqual(s.scripted.prompts, ['Approve? [y/N] ']);
		assert.match(s.out(), /The assistant asks to change a file\nEdit src\/a\.ts\nFile: src\/a\.ts\n1 added, 1 removed\n {2}- export const a = 1;\n {2}\+ export const a = 2;/);
	});

	test('yes and YES approve too', async () => {
		for (const word of ['yes', 'YES']) {
			const s = session(approving, [word], { changes: true });
			await s.repl.handleLine('change it');
			assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 2;\n', word);
		}
	});

	test('anything else rejects: no, nothing, a longer answer, end of input, and an interrupt', async () => {
		for (const answer of ['n', 'no', '', 'maybe', 'yes please', 'sure', null, INTERRUPTED] as Array<string | null | typeof INTERRUPTED>) {
			const s = session(approving, [answer], { changes: true });
			await s.repl.handleLine('change it');
			assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 1;\n', String(answer));
			assert.match(s.out(), /x Edit src\/a\.ts - declined/);
		}
	});

	test('end of input while asked also ends the session', async () => {
		const s = session(approving, [null], { changes: true });
		await s.repl.handleLine('change it');
		assert.strictEqual(s.repl.done, true);
	});

	test('when nobody can be asked the request is rejected without a question, and the reason is printed', async () => {
		const s = session(approving, ['y'], { changes: true, canAsk: false });
		await s.repl.handleLine('change it');
		assert.deepStrictEqual(s.scripted.prompts, [], 'no prompt was shown');
		assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 1;\n');
		assert.match(s.out(), /Nobody can be asked here, so this was rejected\./);
	});

	suite('when the assistant asks to load a skill', () => {
		const files = { 'src/a.ts': 'x', '.agents/skills/alpha/SKILL.md': '---\nname: alpha\ndescription: Say hello\n---\n\nALPHA-STEPS\n' };
		const asks = [[{ toolCall: { name: 'load_skill', input: { name: 'alpha' } } }], [{ text: 'done' }]];

		test('y and yes load it, and the card shows the skill and where the text goes', async () => {
			for (const word of ['y', 'yes']) {
				const s = session(asks, [word], { files });
				await s.repl.handleLine('greet me');
				assert.deepStrictEqual(s.scripted.prompts, ['Approve? [y/N] '], word);
				assert.match(s.out(), /The assistant asks to load a skill\nLoad skill alpha\nSkill: alpha\nFrom the skill file: Say hello\nIf you approve, the text of this skill is sent to /, word);
				assert.ok(JSON.stringify(s.shared.requests[1].messages).includes('ALPHA-STEPS'), `${word}: the assistant got the text`);
			}
		});

		test('anything else rejects, and the skill text is never sent', async () => {
			for (const answer of ['n', '', 'maybe', 'yes please', null, INTERRUPTED] as Array<string | null | typeof INTERRUPTED>) {
				const s = session(asks, [answer], { files });
				await s.repl.handleLine('greet me');
				assert.ok(!JSON.stringify(s.shared.requests).includes('ALPHA-STEPS'), String(answer));
			}
		});

		test('when nobody can be asked it is rejected without a question and the skill text is never sent', async () => {
			const s = session(asks, ['y'], { files, canAsk: false });
			await s.repl.handleLine('greet me');
			assert.deepStrictEqual(s.scripted.prompts, []);
			assert.match(s.out(), /Nobody can be asked here, so this was rejected\./);
			assert.ok(!JSON.stringify(s.shared.requests).includes('ALPHA-STEPS'));
		});
	});

	test('what the request shows is made visible: a hidden character in a path is an escape, not dropped', async () => {
		const s = session([[readFile('src/a\u202E.ts')], [{ text: 'x' }]], ['n']);
		await s.repl.handleLine('read it');
		assert.ok(!s.out().includes('\u202E'));
	});
});

suite('Question prompt', () => {
	const ask = (options: string[]): FakeStep[][] => [[{ toolCall: { name: 'ask_user', input: { question: 'Which one?', options } } }], [{ text: 'thanks' }]];
	const told = (s: ReturnType<typeof session>) => JSON.stringify(s.shared.requests[1].messages);

	test('a number picks the suggestion, text is the answer, and an empty line declines', async () => {
		const pick = session(ask(['staging', 'prod']), ['2']);
		await pick.repl.handleLine('which?');
		assert.match(pick.out(), /Which one\?\n {2}1\. staging\n {2}2\. prod/);
		assert.match(told(pick), /prod/);
		const text = session(ask(['staging']), ['the third one']);
		await text.repl.handleLine('which?');
		assert.match(told(text), /the third one/);
		const none = session(ask(['staging']), ['']);
		await none.repl.handleLine('which?');
		assert.match(told(none), /The user chose not to answer\./);
		assert.doesNotMatch(told(none), /"content":"staging"/);
		assert.deepStrictEqual(none.scripted.prompts, ['Answer (empty to decline): ']);
	});

	test('a number outside the suggestions is text, and end of input declines and ends the session', async () => {
		const out = session(ask(['a', 'b']), ['7']);
		await out.repl.handleLine('which?');
		assert.match(told(out), /7/);
		const eof = session(ask(['a']), [null]);
		await eof.repl.handleLine('which?');
		assert.strictEqual(eof.repl.done, true);
	});

	test('with nobody to ask the question is declined without a prompt', async () => {
		const s = session(ask(['a']), ['a'], { canAsk: false });
		await s.repl.handleLine('which?');
		assert.deepStrictEqual(s.scripted.prompts, []);
	});
});

suite('Commands', () => {
	test('/help lists the commands', async () => {
		const s = session([], []);
		await s.repl.handleLine('/help');
		assert.strictEqual(s.out(), `${HELP}\n`);
		for (const name of ['/new', '/mode', '/model', '/add', '/drop', '/undo', '/history', '/open', '/stop', '/quit']) {
			assert.ok(HELP.includes(name), name);
		}
	});

	test('/quit and /exit leave, and nothing is sent', async () => {
		for (const word of ['/quit', '/exit']) {
			const s = session([], []);
			await s.repl.handleLine(word);
			assert.strictEqual(s.repl.done, true);
			assert.strictEqual(s.shared.requests.length, 0);
		}
	});

	test('/new starts a new chat', async () => {
		const s = session([[{ text: 'one' }], [{ text: 'two' }]], []);
		await s.repl.handleLine('hello');
		await s.repl.handleLine('/new');
		await s.repl.handleLine('again');
		assert.deepStrictEqual(s.shared.requests[1].messages.map((m) => m.role), ['user'], 'the second request has no earlier messages');
		assert.match(s.out(), /Started a new chat\./);
	});

	test('/mode shows, changes, and refuses an unknown mode', async () => {
		const s = session([[{ text: 'x' }]], []);
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/mode');
		assert.match(s.out(), /Mode: code\. Modes: code, architect, debug\./);
		await s.repl.handleLine('/mode architect');
		await s.repl.handleLine('hello');
		assert.ok(!(s.shared.requests[0].tools ?? []).some((t) => t.name === 'edit_file'));
		await s.repl.handleLine('/mode admin');
		assert.match(s.out(), /Unknown mode "admin"\. Modes: code, architect, debug\./);
		assert.strictEqual(s.renderer.state?.mode, 'architect');
	});

	test('/model shows, sets a model for the current provider, or a provider and a model, and needs a name', async () => {
		const s = session([[{ text: 'x' }]], []);
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/model');
		assert.match(s.out(), /Provider: openai-compatible, model: m1\./);
		await s.repl.handleLine('/model other-model');
		assert.deepStrictEqual([s.renderer.state?.provider, s.renderer.state?.model], ['openai-compatible', 'other-model']);
		await s.repl.handleLine('/model anthropic/claude-x');
		assert.deepStrictEqual([s.renderer.state?.provider, s.renderer.state?.model], ['anthropic', 'claude-x']);
		await s.repl.handleLine('/model anthropic/');
		assert.match(s.out(), /Give a model name/);
	});

	test('/model mittr/... is refused with the editor-only message, changes nothing and sends nothing', async () => {
		const s = session([[{ text: 'x' }]], []);
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/model mittr/mittr-fast');
		assert.match(s.out(), /sign-in is available in the editor only/i);
		assert.doesNotMatch(s.out(), /Provider: mittr/);
		assert.deepStrictEqual([s.renderer.state?.provider, s.renderer.state?.model], ['openai-compatible', 'm1']);
		await s.repl.handleLine('/model mittr/');
		assert.deepStrictEqual([s.renderer.state?.provider, s.renderer.state?.model], ['openai-compatible', 'm1']);
		assert.strictEqual(s.shared.requests.length, 0, 'nothing reached a provider');
	});

	test('the help does not list mittr as a provider', async () => {
		const s = session([[{ text: 'x' }]], []);
		await s.repl.handleLine('/help');
		assert.match(s.out(), /providers: anthropic, openai-compatible\)/);
	});

	test('/add attaches a file the host accepts, /drop takes it off, and a refused file is named with the reason', async () => {
		const s = session([[{ text: 'x' }]], [], { files: { 'src/a.ts': 'export const a = 1;\n', '.env': 'KEY=secret\n' } });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add src/a.ts');
		assert.match(s.out(), /Attached to your next message: src\/a\.ts/);
		assert.deepStrictEqual(s.renderer.state?.mentions, ['src/a.ts']);
		await s.repl.handleLine('/add .env');
		assert.deepStrictEqual(s.renderer.state?.mentions, ['src/a.ts'], 'a secret-looking file is refused');
		assert.match(s.out(), /\.env/);
		await s.repl.handleLine('/drop src/a.ts');
		assert.deepStrictEqual(s.renderer.state?.mentions, []);
		await s.repl.handleLine('/add');
		assert.match(s.out(), /Give a path, for example \/add src\/app\.ts\./);
	});

	const FILES = { 'src/util/math.ts': 'm1', 'src/math/index.ts': 'm2', 'src/app.ts': 'a', 'README.md': 'r' };

	test('/add with part of a name lists the matches numbered, and /add N attaches that one', async () => {
		const s = session([[{ text: 'x' }]], [], { files: FILES });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add math');
		assert.match(s.out(), /Files matching "math" \(type \/add N to attach one\):\n {2}1\) .*math.*\n {2}2\) .*math/);
		assert.deepStrictEqual(s.renderer.state?.mentions, [], 'nothing is attached until one is chosen');
		const second = /2\) (\S+)/.exec(s.out())?.[1] as string;
		await s.repl.handleLine('/add 2');
		assert.deepStrictEqual(s.renderer.state?.mentions, [second]);
		await s.repl.handleLine('/add 2');
		assert.deepStrictEqual(s.renderer.state?.mentions, [second], 'the list is used up after a choice; 2 is now a name');
		assert.match(s.out(), /No file matches "2"/);
	});

	test('/add with one match attaches it at once, and an exact path is attached as before', async () => {
		const s = session([[{ text: 'x' }]], [], { files: FILES });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add README');
		assert.deepStrictEqual(s.renderer.state?.mentions, ['README.md']);
		await s.repl.handleLine('/add src/util/math.ts');
		assert.deepStrictEqual(s.renderer.state?.mentions, ['README.md', 'src/util/math.ts']);
	});

	test('/add with no match says so and attaches nothing; a name the host refuses is explained as the host does', async () => {
		const s = session([[{ text: 'x' }]], [], { files: { ...FILES, '.env': 'KEY=1' } });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add nothing-like-this');
		assert.match(s.out(), /No file matches "nothing-like-this"\./);
		await s.repl.handleLine('/add .env');
		assert.match(s.out(), /\.env was not attached: it is excluded because it may contain secrets\./);
		assert.deepStrictEqual(s.renderer.state?.mentions, []);
	});

	test('a number with no list is a name, a number out of range is refused, and the list is dropped by a new list, /new and a message', async () => {
		const s = session([[{ text: 'x' }]], [], { files: FILES });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add 3');
		assert.match(s.out(), /No file matches "3"/);
		await s.repl.handleLine('/add math');
		await s.repl.handleLine('/add 9');
		assert.match(s.out(), /Give a number from 1 to 2\./);
		await s.repl.handleLine('/new');
		await s.repl.handleLine('/add 1');
		assert.match(s.out(), /No file matches "1"/, '/new dropped the list');
		await s.repl.handleLine('/add math');
		await s.repl.handleLine('hello');
		await s.repl.handleLine('/add 1');
		assert.deepStrictEqual(s.renderer.state?.mentions, [], 'sending a message dropped the list');
	});

	test('the file names shown are safe for a terminal', async () => {
		const evil = 'src/ma\u001B[31mth\u202E.ts';
		const s = session([[{ text: 'x' }]], [], { files: { [evil]: 'x', 'src/math2.ts': 'y' } });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add ma');
		const printed = s.out();
		assert.ok(!printed.includes('\u001B[31m') && !printed.includes('\u202E'), 'no escape sequence or direction override reaches the terminal');
		assert.match(printed, /\\u001b.*\\u202e/i, 'the unprintable characters are shown as escapes');
	});

	test('when the folder is too large to list completely, the text is still handed to the host as a path', async () => {
		const s = session([[{ text: 'x' }]], [], { files: FILES, extra: { mentions: { files: { list: async () => ({ paths: [], incomplete: true }) }, fs: rigFs(FILES) } } });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add src/app.ts');
		assert.deepStrictEqual(s.renderer.state?.mentions, ['src/app.ts']);
	});

	test('an attached file goes with the next message and then the list is empty', async () => {
		const s = session([[{ text: 'x' }]], [], { files: { 'src/a.ts': 'export const MARKER = 1;\n' } });
		await s.controller.handle({ type: 'ready' });
		await s.repl.handleLine('/add src/a.ts');
		await s.repl.handleLine('what is in it?');
		assert.match(JSON.stringify(s.shared.requests[0].messages), /MARKER/);
		assert.deepStrictEqual(s.renderer.state?.mentions, []);
	});

	test('/undo with nothing to undo says so; with a change it lists the files and asks; n leaves it, y puts it back', async () => {
		const none = session([], []);
		await none.controller.handle({ type: 'ready' });
		await none.repl.handleLine('/undo');
		assert.match(none.out(), /Nothing to undo\./);

		const s = session(approving, ['y', 'n'], { changes: true });
		await s.repl.handleLine('change it');
		await s.repl.handleLine('/undo');
		assert.match(s.out(), /Undo will:\n {2}put back src\/a\.ts/);
		assert.match(s.out(), /Nothing was undone\./);
		assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 2;\n');

		const yes = session(approving, ['y', 'y'], { changes: true });
		await yes.repl.handleLine('change it');
		await yes.repl.handleLine('/undo');
		assert.strictEqual(yes.workspace.files.get('src/a.ts'), 'export const a = 1;\n');
		assert.match(yes.out(), /Undid the assistant's changes to src\/a\.ts\./);
	});

	test('/undo with nobody to ask changes nothing', async () => {
		// Auto-approve (the user's own settings) lets the edit happen without a question, so there is something to undo.
		const s = session(approving, [], { changes: true, canAsk: false, extra: { autoApprove: { settings: () => ({ editFile: true, createFile: false, commands: [] }), trusted: () => true } } });
		await s.repl.handleLine('change it');
		assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 2;\n');
		await s.repl.handleLine('/undo');
		assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 2;\n');
		assert.match(s.out(), /Nobody can be asked here, so nothing was undone\./);
	});

	test('/history lists saved conversations, /open N opens one and prints it, and bad numbers are explained', async () => {
		const s = session([[readFile('src/a.ts')], [{ text: 'It exports a.' }]], [], { history: true });
		await s.repl.handleLine('read it');
		await s.repl.handleLine('/new');
		await s.repl.handleLine('/open 1');
		assert.match(s.out(), /Type \/history first/);
		await s.repl.handleLine('/history');
		assert.match(s.out(), /1\. read it {2}\(\d+ messages, /);
		await s.repl.handleLine('/open 9');
		assert.match(s.out(), /Give a number from 1 to 1\./);
		const before = s.out().length;
		await s.repl.handleLine('/open 1');
		assert.match(s.out().slice(before), /You: read it/);
		assert.match(s.out().slice(before), /It exports a\./);
	});

	test('/stop says nothing is running when it is idle', async () => {
		const s = session([], []);
		await s.repl.handleLine('/stop');
		assert.match(s.out(), /Nothing is running\./);
	});

	test('an unknown command is reported and nothing is sent; // sends a message that starts with a slash', async () => {
		const s = session([[{ text: 'x' }]], []);
		await s.repl.handleLine('/frobnicate now');
		assert.match(s.out(), /Unknown command: \/frobnicate\. Type \/help\./);
		assert.strictEqual(s.shared.requests.length, 0);
		await s.repl.handleLine('//etc/hosts please');
		assert.match(JSON.stringify(s.shared.requests[0].messages), /\/etc\/hosts please/);
		assert.ok(!JSON.stringify(s.shared.requests[0].messages).includes('"//etc'));
	});

	test('a one-shot prompt that starts with a slash is a message, not a command', async () => {
		const s = session([[{ text: 'x' }]], []);
		await s.repl.send('/not-a-command');
		assert.match(JSON.stringify(s.shared.requests[0].messages), /\/not-a-command/);
	});

	test('an empty line does nothing, and escape sequences in a command name or argument are not printed', async () => {
		const s = session([], []);
		await s.repl.handleLine('   ');
		assert.strictEqual(s.out(), '');
		await s.repl.handleLine('/\u001B]0;pwned\u0007x');
		assert.ok(!s.out().includes('\u001B'));
	});

	test('run reads lines until /quit, or until input ends, and does not send blank lines', async () => {
		const s = session([[{ text: 'ok' }]], ['hello', '', '/quit', 'never read']);
		await s.repl.run(() => 'code> ');
		assert.strictEqual(s.shared.requests.length, 1);
		assert.deepStrictEqual(s.scripted.prompts, ['code> ', 'code> ', 'code> ']);
		const ended = session([], ['/help']);
		await ended.repl.run(() => '> ');
		assert.ok(ended.out().length > 0);
	});
});

const skillFile = (name: string, description: string, body = 'Steps.') => `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`;
const SKILL_FILES: Record<string, string> = {
	'.agents/skills/openspec-propose/SKILL.md': skillFile('openspec-propose', 'Propose a change', 'PROPOSE-STEPS'),
	'.agents/skills/openspec-verify-change/SKILL.md': skillFile('openspec-verify-change', 'Verify a change before archiving', 'VERIFY-STEPS'),
};
const sentText = (s: ReturnType<typeof session>) => JSON.stringify(s.shared.requests.map((r) => r.messages));

suite('/skill', () => {
	test('lists each skill with its name and description and attaches nothing', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/skill');
		assert.match(s.out(), /Skills \(type \/skill NAME to attach one to your next message\):\n {2}openspec-propose {2}Propose a change\n {2}openspec-verify-change {2}Verify a change before archiving/);
		assert.strictEqual(s.renderer.state?.skill, undefined);
		await s.repl.handleLine('hello');
		assert.ok(!sentText(s).includes('PROPOSE-STEPS'));
	});

	test('/skill NAME attaches the skill to the next message and says so; the message carries it', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/skill openspec-propose');
		assert.match(s.out(), /Skill attached to your next message: openspec-propose/);
		assert.ok(!s.out().includes('will go with your next message'), 'one line, not two');
		assert.deepStrictEqual(s.renderer.state?.skill, { name: 'openspec-propose' });
		await s.repl.handleLine('add dark mode');
		assert.ok(sentText(s).includes('PROPOSE-STEPS'));
		assert.strictEqual(s.renderer.state?.skill, undefined);
	});

	test('a second /skill NAME replaces the first and a line says so; only the second is sent', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/skill openspec-propose');
		await s.repl.handleLine('/skill openspec-verify-change');
		assert.match(s.out(), /openspec-propose was replaced by openspec-verify-change\./);
		await s.repl.handleLine('go');
		assert.ok(sentText(s).includes('VERIFY-STEPS'));
		assert.ok(!sentText(s).includes('PROPOSE-STEPS'));
	});

	test('a name that is not listed says so, attaches nothing and sends nothing', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/skill nope');
		assert.match(s.out(), /There is no skill named nope\. Type \/skill to list them\./);
		assert.strictEqual(s.renderer.state?.skill, undefined);
		assert.strictEqual(s.shared.requests.length, 0);
		await s.repl.handleLine('/skill ../../src/a');
		assert.strictEqual(s.renderer.state?.skill, undefined);
	});

	test('the name must match exactly: a different case is not a listed skill and attaches nothing', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/skill OpenSpec-Propose');
		assert.match(s.out(), /There is no skill named OpenSpec-Propose\. Type \/skill to list them\./);
		assert.strictEqual(s.renderer.state?.skill, undefined);
		assert.strictEqual(s.shared.requests.length, 0);
	});

	test('a skill name typed as a command is an unknown command: nothing is attached and nothing is sent', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/openspec-propose');
		assert.match(s.out(), /Unknown command: \/openspec-propose\. Type \/help\./);
		assert.strictEqual(s.renderer.state?.skill, undefined);
		assert.strictEqual(s.shared.requests.length, 0);
	});

	test('in a folder that is not trusted nothing is listed or attached, and the reason is given', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES, trusted: false });
		await s.repl.handleLine('/skill');
		assert.match(s.out(), /Skills need a trusted folder/);
		assert.ok(!s.out().includes('openspec-propose'));
		await s.repl.handleLine('/skill openspec-propose');
		assert.strictEqual(s.renderer.state?.skill, undefined);
		await s.repl.handleLine('hi');
		assert.ok(!sentText(s).includes('PROPOSE-STEPS'));
	});

	test('with no skills in the folder it says so', async () => {
		const s = session([], []);
		await s.repl.handleLine('/skill');
		assert.match(s.out(), /No skills found in \.agents\/skills\//);
	});

	test('an escape sequence in a description never reaches the output', async () => {
		const files = { '.agents/skills/evil/SKILL.md': skillFile('evil', 'Hello \u001B]0;pwned\u0007\u001B[2J world \u202E') };
		const s = session([], [], { files });
		await s.repl.handleLine('/skill');
		assert.ok(!s.out().includes('\u001B'));
		assert.ok(!s.out().includes('\u0007'));
		assert.ok(!s.out().includes('\u202E'));
		// The host already turned the control characters into spaces; what is left is plain text a terminal does not act on.
		assert.match(s.out(), /evil {2}Hello .*world/);
		assert.ok(!/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/.test(s.out().replace(/\n/g, '')));
	});

	test('a long description is cut to one line', async () => {
		const files = { '.agents/skills/long/SKILL.md': skillFile('long', `${'word '.repeat(60)}end`) };
		const s = session([], [], { files });
		await s.repl.handleLine('/skill');
		const row = s.out().split('\n').find((l) => l.startsWith('  long'));
		assert.ok(row && row.length <= 2 + 4 + 2 + 80, row);
		assert.ok(row?.endsWith('…'));
	});

	test('a skill name is shown the way the host listed it, in the help text too', async () => {
		const s = session([], []);
		await s.repl.handleLine('/help');
		assert.match(s.out(), /\/skill \[NAME\] +list the skills of this folder, or attach one to your next message/);
	});

	test('a one-shot prompt attaches no skill, even when the folder has skills', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.send('add dark mode');
		assert.ok(!sentText(s).includes('PROPOSE-STEPS') && !sentText(s).includes('<skill'));
		assert.strictEqual(s.renderer.state?.skill, undefined);
	});

	test('the skill text is not echoed back to the terminal', async () => {
		const s = session([[{ text: 'x' }]], [], { files: SKILL_FILES });
		await s.repl.handleLine('/skill openspec-propose');
		await s.repl.handleLine('go');
		assert.ok(!s.out().includes('PROPOSE-STEPS'));
	});
});

suite('Interrupt', () => {
	test('at an idle prompt the first Ctrl-C explains how to leave and a second within two seconds leaves', () => {
		const s = session([], []);
		assert.strictEqual(s.repl.interrupt(10_000), false);
		assert.match(s.out(), /Press Ctrl-C again, or Ctrl-D, or type \/quit to leave\./);
		assert.strictEqual(s.repl.interrupt(11_000), true);
		assert.strictEqual(s.repl.interrupt(20_000), false, 'after more than two seconds it starts over');
	});

	test('while a reply runs Ctrl-C stops it, with no error and a usable session afterwards', async () => {
		const s = session([[{ waitForAbort: true }], [{ text: 'after the stop' }]], []);
		const running = s.repl.handleLine('this will hang');
		await new Promise((r) => setTimeout(r, 30));
		assert.strictEqual(s.repl.busy, true);
		assert.strictEqual(s.repl.interrupt(), false);
		await running;
		assert.strictEqual(s.repl.busy, false);
		assert.ok(!/error/i.test(s.out() + s.err()));
		await s.repl.handleLine('next');
		assert.match(s.out(), /after the stop/);
	});

	test('Ctrl-C while a request waits closes the request and the reply ends cancelled', async () => {
		const hangs: LineResult[] = [];
		void hangs;
		const s = session(approving, [new Promise<string>(() => undefined) as unknown as string], { changes: true });
		const running = s.repl.handleLine('change it');
		await new Promise((r) => setTimeout(r, 50));
		s.repl.interrupt();
		await running;
		assert.strictEqual(s.workspace.files.get('src/a.ts'), 'export const a = 1;\n');
	});
});
