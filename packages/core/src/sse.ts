/** One server-sent event. `data` joins multiple `data:` lines with "\n". */
export interface SseEvent {
	event?: string;
	data: string;
}

/**
 * Parses a server-sent-events byte stream. Decodes UTF-8 incrementally, so characters split across
 * reads survive, and accepts LF, CRLF, and CR line endings. An event is dispatched at a blank line;
 * an unfinished event at the end of the stream is dropped, as the SSE spec requires.
 */
export async function* parseSse(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<SseEvent> {
	const decoder = new TextDecoder('utf-8');
	let buffer = '';
	let eventName: string | undefined;
	let dataLines: string[] = [];

	function* consume(lines: string[]): Generator<SseEvent> {
		for (const line of lines) {
			if (line === '') {
				if (dataLines.length > 0) {
					yield eventName === undefined ? { data: dataLines.join('\n') } : { event: eventName, data: dataLines.join('\n') };
				}
				eventName = undefined;
				dataLines = [];
				continue;
			}
			if (line.startsWith(':')) {
				continue;
			}
			const colon = line.indexOf(':');
			const field = colon === -1 ? line : line.slice(0, colon);
			let value = colon === -1 ? '' : line.slice(colon + 1);
			if (value.startsWith(' ')) {
				value = value.slice(1);
			}
			if (field === 'data') {
				dataLines.push(value);
			} else if (field === 'event') {
				eventName = value;
			}
			// id, retry, and unknown fields are ignored.
		}
	}

	for await (const chunk of chunks) {
		buffer += decoder.decode(chunk, { stream: true });

		// Hold back a trailing CR: it may be the first half of a CRLF split across reads.
		let hold = '';
		if (buffer.endsWith('\r')) {
			hold = '\r';
			buffer = buffer.slice(0, -1);
		}
		buffer = buffer.replace(/\r\n?/g, '\n');

		const lines = buffer.split('\n');
		buffer = (lines.pop() ?? '') + hold;
		yield* consume(lines);
	}

	// End of stream: a held CR is now a real line ending. Any unfinished line or event is dropped.
	buffer += decoder.decode();
	const lines = buffer.replace(/\r\n?/g, '\n').split('\n');
	lines.pop();
	yield* consume(lines);
}

/** Yields the body of a fetch Response as byte chunks and releases the reader when done or abandoned. */
export async function* bodyChunks(response: Response): AsyncGenerator<Uint8Array> {
	if (!response.body) {
		return;
	}
	const reader = response.body.getReader();
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) {
				return;
			}
			if (value) {
				yield value;
			}
		}
	} finally {
		await reader.cancel().catch(() => undefined);
		reader.releaseLock();
	}
}
