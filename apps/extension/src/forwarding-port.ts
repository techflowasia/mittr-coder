import type { HostToWebview } from '@mittr/protocol';

/** Where the controller's messages go: the page of the chat view that is attached now. */
export interface ViewTarget {
	post(message: HostToWebview): void;
}

/**
 * The controller's panel when the chat is a view that VS Code can recreate: the controller lives for the window, and
 * this forwards what it shows to whichever view is attached, dropping messages while none is (the page asks for the
 * current state with `ready` when it loads, so a view that appears later starts from the truth).
 */
export class ForwardingPort {
	private target: ViewTarget | undefined;

	constructor(private readonly onWaiting: (count: number) => void) {}

	/** The view that is shown now; it replaces any earlier one. */
	attach(target: ViewTarget): void {
		this.target = target;
	}

	/** A view went away. Only the attached one can detach itself, so a late call cannot detach a newer view. */
	detach(target: ViewTarget): void {
		if (this.target === target) {
			this.target = undefined;
		}
	}

	get attached(): boolean {
		return this.target !== undefined;
	}

	post(message: HostToWebview): void {
		this.target?.post(message);
	}

	waiting(count: number): void {
		this.onWaiting(count);
	}
}
