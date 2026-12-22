type Phase = 'setup' | 'activation' | 'fixtures' | 'body' | 'open' | 'direct' | 'dispatch' | 'teardown' | 'close';

export function createTiming(enabled: boolean, emit = console.log, now = () => performance.now()) {
	let attempt = 0;
	let caseId = 0;
	let id = 0;
	const pending = new Set<() => void>();
	function start(phase: Phase, active?: boolean) {
		if (!enabled) { return () => {}; }
		const span = { run: process.pid, caseId, attempt, id: ++id, phase, active };
		const write = (state: string, ms?: number) => emit('QA_TIMING ' + JSON.stringify({ ...span, state, ms }));
		write('start');
		const begin = now();
		const incomplete = () => write('incomplete', now() - begin);
		pending.add(incomplete);
		return (failed = false) => {
			const elapsed = now() - begin;
			write(!pending.delete(incomplete) ? 'late' : failed ? 'error' : 'end', elapsed);
		};
	}
	function flush() {
		for (const incomplete of pending) { incomplete(); }
		pending.clear();
	}
	async function measure<T>(phase: Phase, action: () => PromiseLike<T>, active?: boolean): Promise<T> {
		const end = start(phase, active);
		try {
			const result = await action();
			end();
			return result;
		} catch (error) {
			end(true);
			throw error;
		}
	}
	return { start, measure, flush, next(index: number) { flush(); caseId = index; attempt++; } };
}
