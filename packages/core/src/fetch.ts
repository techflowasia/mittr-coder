/** The subset of `fetch` the adapters use. Injectable so tests never touch the network. */
export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;
