/** Produces unique message ids. Injectable so tests are deterministic. */
export type IdGenerator = () => string;

export const defaultIdGenerator: IdGenerator = () => globalThis.crypto.randomUUID();
