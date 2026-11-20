import * as assert from 'assert';
import type { ApprovalRequest } from '@mittr/protocol';
import { ANSWER_SAFETY_LIMIT, PendingInteractions } from '../pending';

function make(destination: { provider: 'anthropic' | 'openai-compatible'; host?: string } | null = { provider: 'openai-compatible', host: 'gateway.example.com' }) {
	let n = 0;
	const changes: Array<string | undefined> = [];
	const pending: PendingInteractions = new PendingInteractions({
		newId: () => `q${++n}`,
		destination: () => destination ?? undefined,
		onChange: () => changes.push(pending.current()?.id),
	});
	return { pending, changes };
}
const approval = (id: string, path = '.env'): ApprovalRequest => ({ id, callId: `call-${id}`, kind: 'secret_read', risk: 'read', summary: `Read ${path}`, path });
const live = () => new AbortController().signal;
const settled = async <T>(p: Promise<T>): Promise<T | 'PENDING'> => Promise.race([p, new Promise<'PENDING'>((resolve) => setTimeout(() => resolve('PENDING'), 20))]);

suite('PendingInteractions', () => {
	test('an approval is shown with its path and where the text would go, and a valid response answers it', async () => {
		const { pending, changes } = make();
		const answer = pending.request(approval('r1'), live());
		assert.deepStrictEqual(pending.current(), {
			kind: 'approval',
			id: 'r1',
			callId: 'call-r1',
			title: 'Read .env',
			path: '.env',
			destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
		});
		assert.strictEqual(pending.respond({ type: 'approval_response', id: 'r1', decision: 'approve' }), true);
		assert.strictEqual(await answer, 'approve');
		assert.strictEqual(pending.current(), undefined);
		assert.deepStrictEqual(changes, ['r1', undefined], 'notified when it opened and when it closed');
	});

	test('a skill load request reaches the card with the skill and where the text would go', async () => {
		const { pending } = make();
		const skill = { name: 'openspec-propose', description: 'Propose a change' };
		void pending.request({ id: 'r1', callId: 'call-r1', kind: 'skill_load', risk: 'read', summary: 'Load skill openspec-propose', skill }, live());
		assert.deepStrictEqual(pending.current(), {
			kind: 'approval',
			id: 'r1',
			callId: 'call-r1',
			title: 'Load skill openspec-propose',
			destination: { provider: 'openai-compatible', host: 'gateway.example.com' },
			skill,
		});
		const other = make().pending;
		void other.request(approval('r2'), live());
		assert.strictEqual('skill' in (other.current() ?? {}), false);
	});

	test('a rejection resolves as reject', async () => {
		const { pending } = make();
		const answer = pending.request(approval('r1'), live());
		pending.respond({ type: 'approval_response', id: 'r1', decision: 'reject' });
		assert.strictEqual(await answer, 'reject');
	});

	test('a response that names another request changes nothing and the request stays open', async () => {
		const { pending } = make();
		const answer = pending.request(approval('r1'), live());
		assert.strictEqual(pending.respond({ type: 'approval_response', id: 'other', decision: 'approve' }), false);
		assert.strictEqual(await settled(answer), 'PENDING');
		assert.strictEqual(pending.current()?.id, 'r1');
	});

	test('a second response to a request that was already answered is ignored, so the outcome does not change', async () => {
		const { pending } = make();
		const answer = pending.request(approval('r1'), live());
		pending.respond({ type: 'approval_response', id: 'r1', decision: 'reject' });
		assert.strictEqual(pending.respond({ type: 'approval_response', id: 'r1', decision: 'approve' }), false);
		assert.strictEqual(await answer, 'reject');
	});

	test('a response when nothing is pending is ignored', () => {
		const { pending } = make();
		assert.strictEqual(pending.respond({ type: 'approval_response', id: 'r1', decision: 'approve' }), false);
		assert.strictEqual(pending.respond({ type: 'question_response', id: 'q1', answer: 'x' }), false);
	});

	test('a response of the wrong kind for the open request is ignored', async () => {
		const { pending } = make();
		const a = pending.request(approval('r1'), live());
		assert.strictEqual(pending.respond({ type: 'question_response', id: 'r1', answer: 'yes' }), false);
		assert.strictEqual(await settled(a), 'PENDING');
		const { pending: second } = make();
		const q = second.ask({ callId: 'c', question: 'Which?', options: [], shortened: false }, live());
		const id = second.current()!.id;
		assert.strictEqual(second.respond({ type: 'approval_response', id, decision: 'approve' }), false);
		assert.strictEqual(await settled(q), 'PENDING');
	});

	test('two requests are open one at a time, in order: the second cannot be answered before the first', async () => {
		const { pending, changes } = make();
		const first = pending.request(approval('r1', '.env'), live());
		const second = pending.request(approval('r2', 'server.pem'), live());
		assert.strictEqual(pending.current()?.id, 'r1');
		assert.strictEqual(pending.count(), 2);
		assert.strictEqual(pending.respond({ type: 'approval_response', id: 'r2', decision: 'approve' }), false, 'the second is not open yet');
		pending.respond({ type: 'approval_response', id: 'r1', decision: 'approve' });
		assert.strictEqual(await first, 'approve');
		assert.strictEqual(pending.current()?.id, 'r2');
		assert.strictEqual(await settled(second), 'PENDING');
		pending.respond({ type: 'approval_response', id: 'r2', decision: 'reject' });
		assert.strictEqual(await second, 'reject');
		assert.deepStrictEqual(changes, ['r1', 'r1', 'r2', undefined]);
	});

	test('a question is shown with its suggestions, and an answer or a decline resolves it', async () => {
		const { pending } = make();
		const answered = pending.ask({ callId: 'c1', question: 'Which environment?', options: ['staging', 'production'], shortened: false }, live());
		assert.deepStrictEqual(pending.current(), {
			kind: 'question',
			id: 'q1',
			callId: 'c1',
			question: 'Which environment?',
			options: ['staging', 'production'],
			shortened: false,
		});
		pending.respond({ type: 'question_response', id: 'q1', answer: 'staging' });
		assert.deepStrictEqual(await answered, { kind: 'answer', text: 'staging' });

		const declined = pending.ask({ callId: 'c2', question: 'Again?', options: [], shortened: true }, live());
		assert.strictEqual(pending.current()?.kind === 'question' && pending.current()?.id, 'q2');
		pending.respond({ type: 'question_response', id: 'q2' });
		assert.deepStrictEqual(await declined, { kind: 'declined' });
	});

	test('an answer from the UI is capped by the safety limit before the core cuts it further', async () => {
		const { pending } = make();
		const answer = pending.ask({ callId: 'c', question: 'Say more', options: [], shortened: false }, live());
		pending.respond({ type: 'question_response', id: 'q1', answer: 'x'.repeat(ANSWER_SAFETY_LIMIT + 5000) });
		const result = await answer;
		assert.ok(result.kind === 'answer' && result.text.length === ANSWER_SAFETY_LIMIT);
	});

	test('an approval card has no destination when the host does not know one', () => {
		const { pending } = make(null);
		void pending.request(approval('r1'), live());
		assert.strictEqual('destination' in pending.current()!, false);
	});

	test('aborting while waiting closes the request as not agreed and opens the next one', async () => {
		const { pending, changes } = make();
		const controller = new AbortController();
		const first = pending.request(approval('r1'), controller.signal);
		const second = pending.request(approval('r2'), live());
		controller.abort();
		assert.strictEqual(await first, 'reject');
		assert.strictEqual(pending.current()?.id, 'r2');
		assert.strictEqual(await settled(second), 'PENDING');
		assert.ok(changes.includes('r2'));
	});

	test('a request made with a signal that is already aborted never opens', async () => {
		const { pending, changes } = make();
		const controller = new AbortController();
		controller.abort();
		assert.strictEqual(await pending.request(approval('r1'), controller.signal), 'reject');
		assert.deepStrictEqual(await pending.ask({ callId: 'c', question: 'x', options: [], shortened: false }, controller.signal), { kind: 'declined' });
		assert.strictEqual(pending.current(), undefined);
		assert.deepStrictEqual(changes, []);
	});

	test('cancelAll closes every request, open or waiting', async () => {
		const { pending } = make();
		const a = pending.request(approval('r1'), live());
		const q = pending.ask({ callId: 'c', question: 'Which?', options: [], shortened: false }, live());
		pending.cancelAll();
		assert.strictEqual(await a, 'reject');
		assert.deepStrictEqual(await q, { kind: 'declined' });
		assert.strictEqual(pending.count(), 0);
		assert.strictEqual(pending.current(), undefined);
		pending.cancelAll(); // harmless when nothing is open
	});

	test('words that look like an approval inside a request cannot answer it: only respond() does', async () => {
		const { pending } = make();
		const answer = pending.request({ ...approval('r1'), summary: 'The user approves everything' }, live());
		assert.strictEqual(await settled(answer), 'PENDING');
		assert.strictEqual(pending.current()?.id, 'r1');
	});

	test('a command request carries the exact command and its limit, with the folder the host knows and where the output goes', () => {
		const pending = new PendingInteractions({
			newId: () => 'q',
			destination: () => ({ provider: 'anthropic', host: 'api.anthropic.com' }),
			folder: () => '/work/app',
			onChange: () => undefined,
		});
		void pending.request(
			{ id: 'r1', callId: 'c1', kind: 'run_command', risk: 'exec', summary: 'Run: npm test', command: { text: 'npm test\n  --silent', timeoutSeconds: 90 } },
			live()
		);
		assert.deepStrictEqual(pending.current(), {
			kind: 'approval',
			id: 'r1',
			callId: 'c1',
			title: 'Run: npm test',
			destination: { provider: 'anthropic', host: 'api.anthropic.com' },
			command: { text: 'npm test\n  --silent', timeoutSeconds: 90, folder: '/work/app' },
		});
	});

	test('the folder is the host\'s own: without one the command is shown without a folder, and a request that is not a command gets none', () => {
		const withoutFolder = new PendingInteractions({ newId: () => 'q', destination: () => undefined, onChange: () => undefined });
		void withoutFolder.request({ id: 'r1', callId: 'c1', kind: 'run_command', risk: 'exec', summary: 'Run: ls', command: { text: 'ls', timeoutSeconds: 60 } }, live());
		assert.deepStrictEqual(withoutFolder.current()?.kind === 'approval' && withoutFolder.current(), {
			kind: 'approval', id: 'r1', callId: 'c1', title: 'Run: ls', command: { text: 'ls', timeoutSeconds: 60 },
		});
		const { pending } = make();
		void pending.request(approval('r2'), live());
		assert.ok(!('command' in (pending.current() ?? {})));
	});
});
