import { ProviderError, type FetchFn } from '@mittr/core';
import { MITTR_ORIGINS, type MittrEnvironment } from './mittr-environment';
import { MITTR_SIGN_IN_REQUIRED, type MittrSession } from './mittr-session';

/** One model the signed-in person may use. The alias is opaque: it is sent back unchanged as the model name. */
export interface MittrModel {
	alias: string;
	label: string;
	family?: string;
}

export type CatalogResult =
	| { ok: true; models: MittrModel[] }
	/** `models` is the last list that loaded, so the chat stays usable. */
	| { ok: false; message: string; models: MittrModel[] };

export interface MittrCatalogDeps {
	session: MittrSession;
	fetch: FetchFn;
	environment: () => MittrEnvironment;
}

/** The code the gateway answers with when a model has been withdrawn from desktop use. */
export const MODEL_WITHDRAWN_CODE = 'agent_not_granted';

function parseModels(json: unknown): MittrModel[] | undefined {
	const list = (json as { models?: unknown } | null)?.models;
	if (!Array.isArray(list)) {
		return undefined;
	}
	const seen = new Set<string>();
	const models: MittrModel[] = [];
	for (const entry of list) {
		const item = entry as Record<string, unknown> | null;
		if (typeof item !== 'object' || item === null || typeof item.alias !== 'string' || item.alias.length === 0) {
			continue;
		}
		if (seen.has(item.alias)) {
			continue;
		}
		seen.add(item.alias);
		const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : item.alias;
		models.push(typeof item.family === 'string' ? { alias: item.alias, label, family: item.family } : { alias: item.alias, label });
	}
	return models;
}

/** The models of the signed-in person, loaded from the catalog and kept for the picker. */
export class MittrCatalog {
	private list: MittrModel[] = [];
	private loading: Promise<CatalogResult> | undefined;
	private generation = 0;
	private sessionGeneration = 0;
	private environment: MittrEnvironment | undefined;

	constructor(private readonly deps: MittrCatalogDeps) {}

	/** The last list that loaded. A copy: changing it does not change the catalog. */
	models(): MittrModel[] {
		this.checkEnvironment();
		return this.list.map((model) => ({ ...model }));
	}

	/** Forgets the list, for example after sign out. */
	clear(): void {
		this.generation++;
		this.list = [];
		this.loading = undefined;
	}

	/** Invalidates outstanding loads when the stored account may have changed. */
	invalidate(): void {
		this.sessionGeneration++;
		this.clear();
	}

	private checkEnvironment(): void {
		const current = this.deps.environment();
		if (this.environment !== current) {
			this.clear();
			this.environment = current;
		}
	}

	/** Loads the list. Calls that arrive while one is running share its result. A failure keeps the last list. */
	load(): Promise<CatalogResult> {
		this.checkEnvironment();
		if (!this.loading) {
			const generation = this.generation;
			const sessionGeneration = this.sessionGeneration;
			const loading = this.fetchList(generation, sessionGeneration).finally(() => {
				if (this.loading === loading) {
					this.loading = undefined;
				}
			});
			this.loading = loading;
		}
		return this.loading;
	}

	/** Reloads the list when `error` says a model was withdrawn. Returns whether it did. */
	async reloadIfWithdrawn(error: unknown): Promise<boolean> {
		if (!(error instanceof ProviderError) || error.code !== MODEL_WITHDRAWN_CODE) {
			return false;
		}
		await this.load();
		return true;
	}

	private failure(message: string): CatalogResult {
		return { ok: false, message, models: this.models() };
	}

	private async fetchList(generation: number, sessionGeneration: number): Promise<CatalogResult> {
		const environment = this.deps.environment();
		const url = `${MITTR_ORIGINS[environment]}/desktop/catalog`;
		const request = this.deps.session.apiFetch(environment, this.deps.fetch);
		for (let attempt = 0; ; attempt++) {
			let token: string;
			try {
				token = await this.deps.session.accessToken();
			} catch (error) {
				if (error instanceof ProviderError && error.code === MITTR_SIGN_IN_REQUIRED) {
					return this.failure('Sign in to Mittr to see its models.');
				}
				return this.failure('Could not load the list of models from Mittr.');
			}
			// The environment or session may have changed while obtaining (or refreshing) the token.
			// Never send a token to an origin captured for an earlier environment.
			this.checkEnvironment();
			if (generation !== this.generation || sessionGeneration !== this.sessionGeneration) {
				return this.failure('The Mittr session or environment changed while loading models.');
			}
			let response: Response;
			try {
				response = await request(url, {
					headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
					signal: AbortSignal.timeout(20_000),
				});
			} catch {
				return this.failure('Could not load the list of models from Mittr.');
			}
			if (response.status === 401 && attempt === 0) {
				try {
					if (await this.deps.session.renewAfterRejection(token)) {
						continue;
					}
				} catch {
					return this.failure('Could not load the list of models from Mittr.');
				}
				return this.failure('Sign in to Mittr to see its models.');
			}
			if (!response.ok) {
				return this.failure('Could not load the list of models from Mittr.');
			}
			const models = parseModels(await response.json().catch(() => undefined));
			if (!models) {
				return this.failure('Mittr sent a list of models that could not be read.');
			}
			this.checkEnvironment();
			if (generation !== this.generation || sessionGeneration !== this.sessionGeneration) {
				return this.failure('The Mittr session or environment changed while loading models.');
			}
			this.list = models;
			return { ok: true, models: this.models() };
		}
	}
}
