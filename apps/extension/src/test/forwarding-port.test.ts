import * as assert from 'assert';
import type { HostToWebview } from '@mittr/protocol';
import { ForwardingPort, type ViewTarget } from '../forwarding-port';

const message = (n: number): HostToWebview => ({ type: 'event', event: { type: 'message_delta', messageId: 'a', text: String(n) } });
const target = () => {
	const seen: HostToWebview[] = [];
	const t: ViewTarget & { seen: HostToWebview[] } = { seen, post: (m) => void seen.push(m) };
	return t;
};

suite('ForwardingPort', () => {
	test('messages go to the attached view', () => {
		const port = new ForwardingPort(() => undefined);
		const view = target();
		port.attach(view);
		port.post(message(1));
		assert.deepStrictEqual(view.seen, [message(1)]);
	});

	test('messages are dropped while no view is attached, and nothing is delivered later', () => {
		const port = new ForwardingPort(() => undefined);
		port.post(message(1));
		const view = target();
		port.attach(view);
		assert.deepStrictEqual(view.seen, []);
		port.detach(view);
		port.post(message(2));
		assert.deepStrictEqual(view.seen, []);
		assert.strictEqual(port.attached, false);
	});

	test('a new view replaces the old one, and the old one cannot detach the new one', () => {
		const port = new ForwardingPort(() => undefined);
		const first = target();
		const second = target();
		port.attach(first);
		port.attach(second);
		port.detach(first);
		port.post(message(1));
		assert.deepStrictEqual(second.seen, [message(1)]);
		assert.deepStrictEqual(first.seen, []);
		assert.strictEqual(port.attached, true);
	});

	test('the number of waiting requests is reported whether or not a view is attached', () => {
		const counts: number[] = [];
		const port = new ForwardingPort((n) => void counts.push(n));
		port.waiting(1);
		port.attach(target());
		port.waiting(0);
		assert.deepStrictEqual(counts, [1, 0]);
	});
});
