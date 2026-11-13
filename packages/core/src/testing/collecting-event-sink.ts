import type { AgentEvent } from '@mittr/protocol';
import type { EventSink } from '../ports';

/** In-memory EventSink that records every event, for tests. */
export class CollectingEventSink implements EventSink {
	readonly events: AgentEvent[] = [];

	emit(event: AgentEvent): void {
		this.events.push(event);
	}

	types(): string[] {
		return this.events.map((e) => (e.type === 'done' ? `done:${e.reason}` : e.type));
	}
}
