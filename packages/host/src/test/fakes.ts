import type { HostToWebview, KeyProviderId, PanelState } from '@mittr/protocol';
import type { FilesPort } from '../history-store';
import type {
	EditorPort,
	EditorSnapshot,
	KeyPromptPort,
	PanelPort,
	SecretsPort,
	SetupActionsPort,
	SettingsPort,
} from '../ports';

export class FakePanel implements PanelPort {
	readonly messages: HostToWebview[] = [];
	/** Every count the controller reported as waiting for the user, in order. */
	readonly waitingCounts: number[] = [];
	post(message: HostToWebview): void {
		this.messages.push(JSON.parse(JSON.stringify(message)));
	}
	waiting(count: number): void {
		this.waitingCounts.push(count);
	}
	states(): PanelState[] {
		return this.messages.flatMap((m) => (m.type === 'state' || m.type === 'snapshot' ? [m.state] : []));
	}
	last(): PanelState {
		const states = this.states();
		return states[states.length - 1];
	}
}

export class FakeSecrets implements SecretsPort {
	readonly store = new Map<string, string>();
	async get(name: string): Promise<string | undefined> {
		return this.store.get(name);
	}
	async set(name: string, value: string): Promise<void> {
		this.store.set(name, value);
	}
	async delete(name: string): Promise<void> {
		this.store.delete(name);
	}
}

export class FakeSettings implements SettingsPort {
	constructor(private readonly values: Record<string, string | number> = {}) {}
	get(key: string): string | undefined {
		const value = this.values[key];
		return typeof value === 'string' ? value : undefined;
	}
	getNumber(key: string): number | undefined {
		const value = this.values[key];
		return typeof value === 'number' ? value : undefined;
	}
}

export class FakeEditor implements EditorPort {
	constructor(public snapshot: EditorSnapshot | undefined = undefined) {}
	current(): EditorSnapshot | undefined {
		return this.snapshot;
	}
}

export function fileSnapshot(overrides: Partial<EditorSnapshot> = {}): EditorSnapshot {
	return {
		scheme: 'file',
		fsPath: '/ws/src/app.ts',
		relativePath: 'src/app.ts',
		isUntitled: false,
		text: 'const a = 1;\n',
		...overrides,
	};
}

export class FakePrompt implements KeyPromptPort {
	readonly infos: string[] = [];
	readonly asked: KeyProviderId[] = [];
	constructor(
		private readonly picked: KeyProviderId | undefined,
		private readonly typed: string | undefined
	) {}
	async pickProvider(): Promise<KeyProviderId | undefined> {
		return this.picked;
	}
	async askKey(provider: KeyProviderId): Promise<string | undefined> {
		this.asked.push(provider);
		return this.typed;
	}
	info(message: string): void {
		this.infos.push(message);
	}
}

export class FakeSetup implements SetupActionsPort {
	readonly calls: string[] = [];
	async setKey(provider?: KeyProviderId): Promise<void> {
		this.calls.push(`setKey:${provider}`);
	}
	async openSettings(setting?: string): Promise<void> {
		this.calls.push(`openSettings:${setting}`);
	}
}

/** In-memory folder of saved conversations. `failWrites` makes every write fail, like a full disk. */
export class MemoryFiles implements FilesPort {
	readonly files = new Map<string, string>();
	failWrites = false;
	async read(name: string, maxBytes: number): Promise<string | undefined> {
		const text = this.files.get(name);
		return text !== undefined && text.length <= maxBytes ? text : undefined;
	}
	async writeAtomic(name: string, text: string): Promise<void> {
		if (this.failWrites) {
			throw new Error('disk full');
		}
		this.files.set(name, text);
	}
	async remove(name: string): Promise<void> {
		this.files.delete(name);
	}
	async list(): Promise<string[]> {
		return [...this.files.keys()];
	}
}
