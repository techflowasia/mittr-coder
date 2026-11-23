import { KEY_PROVIDER_IDS, type KeyProviderId, type ProviderStatus } from '@mittr/protocol';
import { redactSecret } from '@mittr/core';
import type { KeyPromptPort, SecretsPort } from './ports';

export function secretName(provider: KeyProviderId): string {
	return `mittr-coder.apiKey.${provider}`;
}

/** What `KeyStore.status` needs from the Mittr session: whether someone is signed in, and the name. Never a token. */
export interface MittrStatusSource {
	status(): Promise<{ signedIn: boolean; displayName?: string }>;
}

/** API keys in secret storage, one per provider. Nothing here returns key material to the UI. */
export class KeyStore {
	/** `mittr` is optional: a host that cannot sign in reports no entry for it. */
	constructor(
		private readonly secrets: SecretsPort,
		private readonly mittr?: MittrStatusSource
	) {}

	async get(provider: KeyProviderId): Promise<string | undefined> {
		const value = await this.secrets.get(secretName(provider));
		return value?.trim() ? value : undefined;
	}

	async set(provider: KeyProviderId, key: string): Promise<void> {
		await this.secrets.set(secretName(provider), key);
	}

	async clear(provider: KeyProviderId): Promise<void> {
		await this.secrets.delete(secretName(provider));
	}

	/**
	 * What the UI may know: whether a key exists for each provider that uses one, and for `mittr` (which has no key)
	 * whether a session exists and whose it is. `keyPresent` means "a credential is present" for every entry.
	 */
	async status(): Promise<ProviderStatus[]> {
		const keyed: ProviderStatus[] = await Promise.all(
			KEY_PROVIDER_IDS.map(async (provider) => ({ provider, keyPresent: (await this.get(provider)) !== undefined }))
		);
		if (!this.mittr) {
			return keyed;
		}
		const session = await this.mittr.status();
		return [
			...keyed,
			{
				provider: 'mittr',
				keyPresent: session.signedIn,
				signedIn: session.signedIn,
				...(session.signedIn && session.displayName ? { displayName: session.displayName } : {}),
			},
		];
	}
}

/** Runs "Set API Key". Cancelling or entering nothing changes nothing. Returns whether a key was saved. */
export async function runSetKeyFlow(store: KeyStore, ui: KeyPromptPort, provider?: KeyProviderId): Promise<boolean> {
	const chosen = provider ?? (await ui.pickProvider());
	if (!chosen) {
		return false;
	}
	const entered = (await ui.askKey(chosen))?.trim();
	if (!entered) {
		return false;
	}
	await store.set(chosen, entered);
	ui.info(`Saved the ${chosen} API key.`);
	return true;
}

/** Runs "Clear API Key". Returns whether a provider was chosen. */
export async function runClearKeyFlow(store: KeyStore, ui: KeyPromptPort, provider?: KeyProviderId): Promise<boolean> {
	const chosen = provider ?? (await ui.pickProvider());
	if (!chosen) {
		return false;
	}
	await store.clear(chosen);
	ui.info(`Cleared the ${chosen} API key.`);
	return true;
}

/** Removes a key from text that is about to be shown or logged. */
export function redactKey(text: string, key: string | undefined): string {
	return redactSecret(text, key);
}
