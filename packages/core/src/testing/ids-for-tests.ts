import type { IdGenerator } from '../ids';

/** A counter for ids in tests: `id1`, `id2`, … */
export function counterIds(): IdGenerator {
	let n = 0;
	return () => `id${++n}`;
}
