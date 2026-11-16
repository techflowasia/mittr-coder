import * as assert from 'assert';
import type { CondenseReport } from '@mittr/protocol';
import { describeCondense } from '../condense-notice';

const base: CondenseReport = { trimmedResults: 0, summarizedMessages: 0, tokensBefore: 80_000, tokensAfter: 30_000, window: 100_000 };

suite('describeCondense', () => {
	test('shortened results: how many, and the estimate before and after against the window', () => {
		const text = describeCondense({ ...base, trimmedResults: 3 });
		assert.match(text, /3 old tool results were shortened/);
		assert.match(text, /about 80,000 → 30,000 of 100,000 tokens/);
		assert.doesNotMatch(text, /summar/);
	});

	test('one result is singular', () => {
		assert.match(describeCondense({ ...base, trimmedResults: 1 }), /1 old tool result was shortened/);
		assert.match(describeCondense({ ...base, summarizedMessages: 1 }), /1 earlier message was summarized/);
	});

	test('a summary says how many messages and that it used one extra request', () => {
		const text = describeCondense({ ...base, summarizedMessages: 8 });
		assert.match(text, /8 earlier messages were summarized \(this used one extra request to the model\)/);
	});

	test('both steps are told together', () => {
		const text = describeCondense({ ...base, trimmedResults: 2, summarizedMessages: 6 });
		assert.match(text, /2 old tool results were shortened, and 6 earlier messages were summarized/);
	});

	test('a failed summary is said to have failed, and no extra-request claim is made', () => {
		const text = describeCondense({ ...base, trimmedResults: 1, summaryFailed: true });
		assert.match(text, /earlier messages could not be summarized because the summary request failed/);
		assert.doesNotMatch(text, /extra request/);
	});

	test('it says the chat still shows everything and the model no longer sees the removed text', () => {
		assert.match(describeCondense({ ...base, trimmedResults: 1 }), /Everything is still on screen; the model no longer sees the removed text\./);
	});

	test('large numbers are written with separators', () => {
		assert.match(describeCondense({ ...base, tokensBefore: 1_234_567, tokensAfter: 999_000, window: 2_000_000, trimmedResults: 1 }), /about 1,234,567 → 999,000 of 2,000,000 tokens/);
	});
});
