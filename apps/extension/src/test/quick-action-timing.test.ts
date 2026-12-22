import * as assert from 'assert';
import { createTiming } from './quick-action-timing';

suite('Quick action timing', () => {
	test('measures nested cold and warm waits without logging values', async () => {
		let time = 0;
		const lines: string[] = [];
		const timer = createTiming(true, (line: string) => lines.push(line), () => time);
		for (const active of [false, true]) {
			timer.next(1);
			await timer.measure('setup', async () => {
				await timer.measure('activation', async () => {
					time += active ? 1 : 50;
					return 'private-value';
				}, active);
				time += 2;
			});
		}
		assert.ok(!lines.join('').includes('private-value'));
		const ends = lines.map(line => JSON.parse(line.slice('QA_TIMING '.length))).filter(e => e.state === 'end');
		assert.deepStrictEqual(ends.map(e => [e.ms, e.active]), [[50, false], [52, undefined], [1, true], [3, undefined]]);
	});

	test('retains errors and distinguishes unfinished spans from late results', async () => {
		const lines: string[] = [];
		const timer = createTiming(true, (line: string) => lines.push(line));
		const error = new Error('private-error');
		await assert.rejects(timer.measure('direct', async () => { throw error; }), e => e === error);
		const late = timer.start('body');
		timer.start('open');
		timer.flush();
		late();
		assert.ok(!lines.join('').includes(error.message));
		assert.deepStrictEqual(lines.map(line => JSON.parse(line.slice('QA_TIMING '.length)).state),
			['start', 'error', 'start', 'start', 'incomplete', 'incomplete', 'late']);
	});

	test('disabled measurements preserve results without clock or output', async () => {
		const forbidden = () => assert.fail('unexpected diagnostics');
		const timer = createTiming(false, forbidden, forbidden);
		assert.strictEqual(await timer.measure('dispatch', async () => 42), 42);
	});
});
