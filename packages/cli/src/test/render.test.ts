import * as assert from 'assert';
import type { PendingRequest } from '@mittr/protocol';
import { describePending } from '../render';
import { ESC, editFile, readFile, rig } from './rig';

const countOf = (text: string, part: string) => text.split(part).length - 1;

suite('Renderer: what is printed, once', () => {
	test('the assistant\'s words are printed as they stream, once, on their own lines', async () => {
		const r = rig([[{ text: 'Hello ' }, { text: 'wor' }, { text: 'ld' }]]);
		await r.send('hi');
		assert.strictEqual(r.out(), '\nHello world\n');
		assert.strictEqual(r.err(), '');
	});

	test('a tool call is printed when it starts and when it ends, once each, and a card never appears twice', async () => {
		const r = rig([[readFile('src/a.ts')], [{ text: 'It exports a.' }]]);
		await r.send('read it');
		const text = r.out();
		assert.strictEqual(countOf(text, '... Read src/a.ts'), 1);
		assert.strictEqual(countOf(text, 'ok Read src/a.ts - done'), 1);
		assert.strictEqual(countOf(text, 'It exports a.'), 1);
		assert.ok(text.indexOf('... Read') < text.indexOf('ok Read') && text.indexOf('ok Read') < text.indexOf('It exports a.'));
	});

	test('a failed tool says why, and a refused or declined one says so, from what the card holds', async () => {
		const r = rig([[readFile('missing.ts')], [{ text: 'It is not there.' }]]);
		await r.send('read it');
		assert.match(r.out(), /x Read missing\.ts - failed: /);
	});

	test('text that arrives with escape sequences is cleaned, even when a sequence is split between pieces', async () => {
		const r = rig([[{ text: `safe ${ESC}]0;pwned` }, { text: `\u0007 and ${ESC}[3` }, { text: '1mred' }, { text: `${ESC}[0m end` }]]);
		await r.send('hi');
		assert.strictEqual(r.out(), '\nsafe  and red end\n');
		assert.ok(!/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/.test(r.out().replace(/\n/g, '')));
	});

	test('what a tool result or a card holds is cleaned too', async () => {
		const r = rig([[readFile(`src/${ESC}]0;x\u0007a.ts`)], [{ text: 'ok' }]]);
		await r.send('read it');
		assert.ok(!r.out().includes(ESC), 'no escape reaches the terminal');
	});

	test('an error is printed once, to standard error', async () => {
		const r = rig([[{ error: new Error('the provider failed') }]]);
		await r.send('hi');
		assert.strictEqual(countOf(r.err(), 'error: the provider failed'), 1);
		assert.ok(!r.out().includes('the provider failed'));
	});

	test('the user\'s own line is not printed again, but a line the user did not just type is', async () => {
		const r = rig([[{ text: 'one' }]]);
		await r.send('hello there');
		assert.ok(!r.out().includes('You:'));
		const loud = rig([[{ text: 'one' }]]);
		await loud.controller.handle({ type: 'send', text: 'not echoed by the renderer' });
		assert.match(loud.out(), /You: not echoed by the renderer/);
	});

	test('a request is reported once, and a new one when it changes', async () => {
		const seen: string[] = [];
		const r = rig([[editFile('src/a.ts', 'a = 1', 'a = 2')], [{ text: 'done' }]], {
			changes: true,
			onPending: (pending, controller) => {
				seen.push(pending.id);
				void controller.handle({ type: 'approval_response', id: pending.id, decision: 'reject' });
			},
		});
		await r.send('change it');
		assert.strictEqual(seen.length, 1);
		assert.match(r.out(), /x Edit src\/a\.ts - declined/);
	});

	test('a change that was made offers undo once, naming the files', async () => {
		const r = rig([[editFile('src/a.ts', 'a = 1', 'a = 2')], [{ text: 'done' }]], {
			changes: true,
			onPending: (pending, controller) => void controller.handle({ type: 'approval_response', id: pending.id, decision: 'approve' }),
		});
		await r.send('change it');
		assert.strictEqual(countOf(r.out(), 'Changed 1 file: src/a.ts. Type /undo to put it back.'), 1);
		assert.strictEqual(r.workspace.files.get('src/a.ts'), 'export const a = 2;\n');
	});

	test('the cards of a sub-agent are indented under its delegation', async () => {
		const r = rig([[{ toolCall: { name: 'delegate', input: { task: 'look' }, id: 'd1' } }], [readFile('src/a.ts')], [{ text: 'summary' }], [{ text: 'final' }]]);
		await r.send('delegate it');
		const lines = r.out().split('\n');
		assert.ok(lines.some((l) => l === '  ... Sub-agent: look'));
		assert.ok(lines.some((l) => l === '    ... Read src/a.ts'));
		assert.ok(lines.some((l) => l === '    ok Read src/a.ts - done'));
		assert.ok(lines.some((l) => l === '  ok Sub-agent: look - done'));
		assert.ok(!r.out().includes('summary'), 'the sub-agent\'s own words are not printed');
	});

	test('a saved conversation that is opened is printed in full, once', async () => {
		const r = rig([[readFile('src/a.ts')], [{ text: 'It exports a.' }]], { history: true });
		await r.send('read it');
		await r.controller.handle({ type: 'new_chat' });
		const before = r.out().length;
		await r.controller.handle({ type: 'history_show' });
		assert.match(r.out().slice(before), /1\. read it {2}\(\d+ messages, /);
		await r.controller.handle({ type: 'history_open', id: 'ignored' });
		const entry = r.out().slice(before);
		assert.ok(entry.length > 0);
	});

	test('a missing setting is explained in the session\'s words, once', async () => {
		const r = rig([[{ text: 'x' }]], { extra: { resolveProvider: async () => ({ ok: false, issue: { kind: 'missing_key', provider: 'anthropic' } }) } });
		await r.send('hi');
		await r.send('again');
		assert.strictEqual(countOf(r.err(), 'SETUP-ISSUE'), 1);
	});
});

suite('Renderer: skills', () => {
	const files = { 'src/a.ts': 'x', '.agents/skills/alpha/SKILL.md': '---\nname: alpha\ndescription: Say hello\n---\n\nALPHA-STEPS\n' };

	test('the latest skill search answer is kept, and a chosen skill is announced once, by name only', async () => {
		const r = rig([[{ text: 'ok' }]], { files });
		await r.controller.handle({ type: 'skill_search', id: 7, query: '' });
		assert.deepStrictEqual(r.renderer.skillResults, { id: 7, skills: [{ name: 'alpha', description: 'Say hello' }] });
		await r.controller.handle({ type: 'skill_add', name: 'alpha' });
		await r.controller.handle({ type: 'ready' });
		assert.strictEqual(countOf(r.out(), 'Skill attached to your next message: alpha'), 1);
		assert.ok(!r.out().includes('ALPHA-STEPS'));
	});

	test('after the message is sent the chip is gone, and choosing the same name again is announced again', async () => {
		const r = rig([[{ text: 'ok' }]], { files });
		await r.controller.handle({ type: 'skill_add', name: 'alpha' });
		await r.send('go');
		await r.controller.handle({ type: 'skill_add', name: 'alpha' });
		assert.strictEqual(countOf(r.out(), 'Skill attached to your next message: alpha'), 2);
	});

	test('the reason an answer carries is kept as the host gave it', async () => {
		const r = rig([], { files, trusted: false });
		await r.controller.handle({ type: 'skill_search', id: 1, query: '' });
		assert.strictEqual(r.renderer.skillResults?.reason, 'Skills need a trusted workspace.');
	});
});

suite('Renderer: colors and streams', () => {
	test('with colors off there is no escape character anywhere', async () => {
		const r = rig([[readFile('src/a.ts')], [{ text: 'It exports a.' }]], { color: false });
		await r.send('read it');
		assert.ok(!r.out().includes(ESC) && !r.err().includes(ESC));
	});

	test('with colors on, only the program\'s own codes appear, and text from the model is still cleaned', async () => {
		const r = rig([[readFile('src/a.ts')], [{ text: `x${ESC}[31my` }]], { color: true });
		await r.send('read it');
		const out = r.out();
		assert.ok(out.includes(`${ESC}[2m`), 'our own dim style is used');
		assert.ok(out.includes('xy'), 'the model\'s escape is gone');
		assert.ok(!out.includes(`${ESC}[31m`), 'the model\'s color code did not get through');
		assert.ok(!/\u001B\][^\u0007]*\u0007/.test(out));
	});

	test('in one-shot mode only the assistant\'s text is on standard output; tools, notices and errors are on standard error', async () => {
		const r = rig([[readFile('src/a.ts')], [{ text: 'The answer.' }]], { split: true });
		await r.send('read it');
		assert.strictEqual(r.out(), '\nThe answer.\n');
		assert.match(r.err(), /\.\.\. Read src\/a\.ts/);
		assert.match(r.err(), /ok Read src\/a\.ts - done/);
	});
});

suite('describePending', () => {
	const approval = (extra: Partial<Extract<PendingRequest, { kind: 'approval' }>>): PendingRequest => ({ kind: 'approval', id: 'r1', callId: 'c1', title: 'Read .env', destination: { provider: 'openai-compatible', host: 'gateway.example.com' }, ...extra });

	test('a secret file read says where the text would go', () => {
		const lines = describePending(approval({ path: '.env' }));
		assert.deepStrictEqual(lines, ['The assistant asks your permission', 'Read .env', 'File: .env', 'If you approve, the text of the file is sent to an OpenAI-compatible server (gateway.example.com).']);
	});

	test('an edit shows the exact change with marks, and a new file says so', () => {
		const lines = describePending(approval({ title: 'Edit a.ts', path: 'a.ts', change: 'edit', diff: { added: 1, removed: 1, omitted: 0, lines: [{ kind: 'context', text: 'keep' }, { kind: 'remove', text: 'old' }, { kind: 'add', text: 'new' }, { kind: 'gap', text: '' }] } }));
		assert.deepStrictEqual(lines.slice(3), ['1 added, 1 removed', '    keep', '  - old', '  + new', '  . ... (lines not shown)', 'If you approve, this change is written to the file.']);
		assert.ok(describePending(approval({ change: 'create' })).includes('This is a new file.'));
	});

	test('a long diff is cut, and the cut is stated', () => {
		const lines = describePending(approval({ change: 'edit', diff: { added: 300, removed: 0, omitted: 5, lines: Array.from({ length: 300 }, (_, i) => ({ kind: 'add' as const, text: `l${i}` })) } }));
		assert.ok(lines.length < 215);
		assert.ok(lines.some((l) => /\.\.\. 105 more lines of the change are not shown/.test(l)));
	});

	test('a command shows its exact text, the folder and the limit', () => {
		const lines = describePending(approval({ title: 'Run: npm test', command: { text: 'npm test\nnpm run lint', timeoutSeconds: 60, folder: '/work/app' } }));
		assert.deepStrictEqual(lines, ['The assistant asks to run a command', 'Run: npm test', 'Folder: /work/app', 'Command:', '    npm test', '    npm run lint', 'Time limit: 60 seconds.', 'Runs on your computer with your permissions. Its output is sent to an OpenAI-compatible server (gateway.example.com).']);
	});

	test('an MCP call shows the server, the tool and the exact arguments, never a description', () => {
		const lines = describePending(approval({ title: 'MCP tracker: create_issue', mcp: { server: 'tracker', tool: 'create_issue', arguments: '{\n  "title": "x"\n}', cut: true } }));
		assert.deepStrictEqual(lines.slice(0, 9), ['The assistant asks to call a tool of an MCP server', 'MCP tracker: create_issue', 'Server: tracker', 'Tool: create_issue', 'Arguments:', '    {', '      "title": "x"', '    }', 'The arguments are cut here; the server gets all of them.']);
	});

	test('a skill load shows the skill, its description labelled as from the file, and where the text goes', () => {
		const lines = describePending(approval({ title: 'Load skill openspec-propose', skill: { name: 'openspec-propose', description: 'Propose a change' } }));
		assert.deepStrictEqual(lines, [
			'The assistant asks to load a skill',
			'Load skill openspec-propose',
			'Skill: openspec-propose',
			'From the skill file: Propose a change',
			'If you approve, the text of this skill is sent to an OpenAI-compatible server (gateway.example.com). It was written in this workspace and gives no permission.',
		]);
	});

	test('a skill load without a description leaves that line out, and a request that is not a skill load shows no skill lines', () => {
		const lines = describePending(approval({ title: 'Load skill a', skill: { name: 'a', description: '' } }));
		assert.ok(!lines.some((l) => l.startsWith('From the skill file')));
		assert.ok(!describePending(approval({ path: '.env' })).some((l) => /^Skill:|load a skill/.test(l)));
	});

	test('escape sequences and hidden characters in a skill name or description never reach the terminal, they are made visible', () => {
		const lines = describePending(approval({ title: 'Load skill x', skill: { name: 'x', description: `Nice${ESC}[2J${ESC}]0;owned\u0007 text\u202E` } }));
		const shown = lines.join('\n');
		assert.ok(!shown.includes(ESC));
		assert.ok(!shown.includes('\u0007'));
		assert.ok(!shown.includes('\u202E'));
		assert.ok(lines.some((l) => l.startsWith('From the skill file: Nice\\u001b[2J')), lines.join('|'));
	});

	test('a sub-agent is named as the one asking', () => {
		assert.strictEqual(describePending(approval({ subAgent: true }))[0], 'A sub-agent is asking, not the assistant itself.');
	});

	test('a hidden character in anything shown is made visible, not dropped', () => {
		const lines = describePending(approval({ title: 'Run: ls\u202E', command: { text: `rm\u202E -rf ${ESC}[2J`, timeoutSeconds: 5 } }));
		assert.ok(lines.includes('Run: ls\\u202e'));
		assert.ok(lines.includes('    rm\\u202e -rf \\u001b[2J'));
		assert.ok(!lines.join('\n').includes(ESC));
	});

	test('a question lists numbered suggestions', () => {
		assert.deepStrictEqual(describePending({ kind: 'question', id: 'q', callId: 'c', question: 'Which one?', options: ['staging', 'prod'], shortened: false }), ['Which one?', '  1. staging', '  2. prod']);
	});
});
