import * as assert from 'assert';
import { FakeProvider } from '@mittr/core/testing';
import { cleanSuggestions, suggest, suggestionRequest } from '../suggest';

suite('Suggestions', () => {
	test('bounds the two raw texts and offers no tools', () => {
		const request = suggestionRequest('m1', 'u'.repeat(3_000), 'a'.repeat(7_000));
		assert.strictEqual(request.model, 'm1');
		assert.strictEqual(request.tools, undefined);
		assert.strictEqual(request.messages.length, 1);
		const data = JSON.parse(request.messages[0].content as string);
		assert.strictEqual(data.untrusted_user_message.length, 2_000);
		assert.strictEqual(data.untrusted_assistant_reply.length, 6_000);
		assert.match(request.system!, /untrusted data/);
	});
	test('filters garbage and triggers, keeps scripts and literal markup', () => {
		assert.deepStrictEqual(cleanSuggestions('(no suggestion)\n<none>\n/skill\n@file\n\u202eทดสอบต่อ\u0000\nทดสอบต่อ\n运行测试\nテストする\nextra'), ['ทดสอบต่อ', '运行测试', 'テストする']);
		assert.deepStrictEqual(cleanSuggestions('**test**\n<b>test</b>'), ['**test**', '<b>test</b>']);
		assert.strictEqual(cleanSuggestions('x'.repeat(300))[0].length, 200);
		assert.deepStrictEqual(cleanSuggestions(' \nnone\n_(no suggestion)_\n'), []);
	});
	test('discards truncated and tool-calling responses', async () => {
		for (const provider of [new FakeProvider([{ text: 'Run tests' }, { truncated: true }]), new FakeProvider([{ toolCall: { name: 'run_command' } }])]) {
			assert.deepStrictEqual(await suggest(provider, suggestionRequest('m', 'u', 'a'), new AbortController().signal), []);
		}
	});
});
