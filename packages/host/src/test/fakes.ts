import { createHash } from 'crypto';
import type { HostToWebview, KeyProviderId, PanelState, SettingKey, SettingValue } from '@mittr/protocol';
import type { FilesPort } from '../history-store';
import type {
	BrowserPort,
	ClockPort,
	ConfirmPort,
	CryptoPort,
	EditorPort,
	EditorSnapshot,
	KeyPromptPort,
	LockPort,
	PanelPort,
	SecretsPort,
	SetupActionsPort,
	SettingsPort,
	SettingsStorePort,
	StoredSetting,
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

/** A writable store that keeps every write, in order, and can say a key is overridden by a workspace. */
export class FakeSettingsStore implements SettingsStorePort {
	readonly writes: Array<{ key: SettingKey; value: SettingValue }> = [];
	readonly opened: Array<'mcp' | 'all'> = [];
	readonly overridden = new Set<SettingKey>();
	constructor(public values: Partial<Record<SettingKey, unknown>> = {}) {}
	read(key: SettingKey): StoredSetting {
		return { value: this.values[key], overridden: this.overridden.has(key) };
	}
	mcpServers: { names: string[]; invalid: number } = { names: [], invalid: 0 };
	mcp(): { names: string[]; invalid: number } {
		return { names: [...this.mcpServers.names], invalid: this.mcpServers.invalid };
	}
	/** Makes every write fail, to test the refusal. */
	failWrites: string | undefined;
	async write(key: SettingKey, value: SettingValue): Promise<void> {
		if (this.failWrites) {
			throw new Error(this.failWrites);
		}
		this.writes.push({ key, value: JSON.parse(JSON.stringify(value)) });
		this.values[key] = value;
	}
	async openSetting(target: 'mcp' | 'all'): Promise<void> {
		this.opened.push(target);
	}
}

/** Answers the dialog with a fixed answer, or waits for the test to answer. Keeps every request it was shown. */
export class FakeConfirm implements ConfirmPort {
	readonly requests: Array<{ title: string; detail: string; action: string }> = [];
	private waiting: Array<(answer: boolean) => void> = [];
	constructor(public answer: boolean | 'wait' = true) {}
	confirm(request: { title: string; detail: string; action: string }): Promise<boolean> {
		this.requests.push(request);
		if (this.answer === 'wait') {
			return new Promise<boolean>((resolve) => this.waiting.push(resolve));
		}
		return Promise.resolve(this.answer);
	}
	/** Answers the dialogs that are waiting. */
	reply(answer: boolean): void {
		const pending = this.waiting;
		this.waiting = [];
		for (const resolve of pending) {
			resolve(answer);
		}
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

/** A clock the test moves by hand. `sleep` moves it forward and resolves at once. */
export class FakeClock implements ClockPort {
	constructor(public time = 1_700_000_000_000) {}
	now(): number {
		return this.time;
	}
	advance(ms: number): void {
		this.time += ms;
	}
	async sleep(ms: number): Promise<void> {
		this.time += ms;
	}
}

/** Predictable "random" values (a counter) and a real SHA-256, so a test can check the challenge against the verifier. */
export class FakeCrypto implements CryptoPort {
	/** Every value returned by `randomHex`, in order. */
	readonly verifiers: string[] = [];
	randomHex(length: number): string {
		const value = String(this.verifiers.length + 1).padStart(length * 2, '0');
		this.verifiers.push(value);
		return value;
	}
	sha256Base64Url(text: string): string {
		return createHash('sha256').update(text).digest('base64url');
	}
}

/**
 * A lock for one process. `beforeGrant` runs while the caller waits for the lock, so a test can model another window
 * that refreshed in the meantime. `timeOut` makes the next `acquire` give up, as when another window holds the lock.
 */
export class FakeLock implements LockPort {
	held = false;
	acquisitions = 0;
	releases = 0;
	timeOut = false;
	beforeGrant: (() => Promise<void> | void) | undefined;
	readonly options: Array<{ timeoutMs: number; staleAfterMs: number }> = [];
	async acquire(options: { timeoutMs: number; staleAfterMs: number }): Promise<(() => Promise<void>) | undefined> {
		this.options.push(options);
		if (this.timeOut) {
			return undefined;
		}
		await this.beforeGrant?.();
		if (this.held) {
			throw new Error('the lock was taken twice');
		}
		this.held = true;
		this.acquisitions++;
		return async () => {
			this.held = false;
			this.releases++;
		};
	}
}

/** Records the addresses it was asked to open. `result` is what `open` answers. */
export class FakeBrowser implements BrowserPort {
	readonly opened: string[] = [];
	result = true;
	async open(url: string): Promise<boolean> {
		this.opened.push(url);
		return this.result;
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
