import type { PanelPort } from '@mittr/host';
import type { HostToWebview, PanelState } from '@mittr/protocol';

/** The most event streams open at once. */
export const MAX_STREAMS = 5;
/** How many messages may wait for one slow stream before it is dropped. */
const MAX_BACKLOG = 1_000;

interface Subscriber {
	controller: ReadableStreamDefaultController<Uint8Array>;
}

const encoder = new TextEncoder();

/**
 * The controller's panel for a server: every message goes to every open stream as one JSON `data:` line. A stream
 * that cannot keep up is dropped instead of letting memory grow.
 */
export class Broadcaster implements PanelPort {
	private readonly subscribers = new Set<Subscriber>();
	private newest: PanelState | undefined;

	get open(): number {
		return this.subscribers.size;
	}

	/** The newest state the controller sent. */
	get state(): PanelState | undefined {
		return this.newest;
	}

	post(message: HostToWebview): void {
		if (message.type === 'state' || message.type === 'snapshot') {
			this.newest = message.state;
		}
		this.send(`data: ${JSON.stringify(message)}\n\n`);
	}

	/** Opens a stream, or returns undefined when `MAX_STREAMS` are open. */
	subscribe(): ReadableStream<Uint8Array> | undefined {
		if (this.subscribers.size >= MAX_STREAMS) {
			return undefined;
		}
		let subscriber: Subscriber | undefined;
		return new ReadableStream<Uint8Array>({
			start: (controller) => {
				subscriber = { controller };
				this.subscribers.add(subscriber);
			},
			cancel: () => {
				if (subscriber) {
					this.subscribers.delete(subscriber);
				}
			},
		});
	}

	/** A comment line, so an idle connection is not closed by something in between. */
	keepAlive(): void {
		this.send(': keep-alive\n\n');
	}

	/** Ends every open stream. */
	closeAll(): void {
		for (const subscriber of this.subscribers) {
			try {
				subscriber.controller.close();
			} catch {
				// already closed
			}
		}
		this.subscribers.clear();
	}

	private send(text: string): void {
		const chunk = encoder.encode(text);
		for (const subscriber of [...this.subscribers]) {
			const room = subscriber.controller.desiredSize;
			try {
				if (room !== null && room <= -MAX_BACKLOG) {
					throw new Error('too far behind');
				}
				subscriber.controller.enqueue(chunk);
			} catch {
				this.subscribers.delete(subscriber);
				try {
					subscriber.controller.close();
				} catch {
					// already closed
				}
			}
		}
	}
}
