export type Parsed<T> = { ok: true; value: T } | { ok: false; reason: string };

export function asObject(input: unknown): Parsed<Record<string, unknown>> {
	if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
		return { ok: true, value: input as Record<string, unknown> };
	}
	return { ok: false, reason: 'the input must be an object.' };
}

/** A string field. `undefined` is allowed only when `required` is false. */
export function stringField(obj: Record<string, unknown>, name: string, required: boolean): Parsed<string | undefined> {
	const value = obj[name];
	if (value === undefined || value === null) {
		return required ? { ok: false, reason: `"${name}" is required.` } : { ok: true, value: undefined };
	}
	return typeof value === 'string' ? { ok: true, value } : { ok: false, reason: `"${name}" must be text.` };
}

/** A whole number of at least 1, or undefined when absent. */
export function positiveIntField(obj: Record<string, unknown>, name: string): Parsed<number | undefined> {
	const value = obj[name];
	if (value === undefined || value === null) {
		return { ok: true, value: undefined };
	}
	return typeof value === 'number' && Number.isInteger(value) && value >= 1
		? { ok: true, value }
		: { ok: false, reason: `"${name}" must be a whole number of at least 1.` };
}
