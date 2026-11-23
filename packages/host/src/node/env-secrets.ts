import { secretName } from '../keys';
import type { SecretsPort, SetupActionsPort } from '../ports';
import type { ProviderId, SetupIssue } from '@mittr/protocol';
import { openAiKeyVariable, type ConfigData } from './config';
import type { Environment } from '../environment';

/** The variable a provider's key is read from. */
export function keyVariable(provider: ProviderId, data: ConfigData): string {
	return provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : openAiKeyVariable(data);
}

/**
 * Keys live in the environment and nowhere else: this port reads them and refuses to store or delete one, so the
 * command line never keeps a key (not in the configuration file, not in history, not in a log).
 */
export class EnvSecrets implements SecretsPort {
	constructor(
		private readonly env: Environment,
		private readonly data: ConfigData
	) {}

	async get(name: string): Promise<string | undefined> {
		for (const provider of ['anthropic', 'openai-compatible'] as const) {
			if (name === secretName(provider)) {
				const value = this.env[keyVariable(provider, this.data)];
				return value && value.trim() !== '' ? value : undefined;
			}
		}
		return undefined;
	}

	async set(): Promise<void> {
		throw new Error('Keys are read from the environment, not stored.');
	}

	async delete(): Promise<void> {
		throw new Error('Keys are read from the environment, not stored.');
	}
}

/** What to do when something is missing: say it in words, since there is nothing to open. */
export function setupActions(data: ConfigData, configFile: string, say: (line: string) => void): SetupActionsPort {
	return {
		setKey: async (provider) => {
			const which: ProviderId = provider ?? 'anthropic';
			say(`Set ${keyVariable(which, data)} in your environment, then start mittr again. Keys are never stored.`);
		},
		openSettings: async (setting) => {
			say(`Edit ${configFile}${setting ? ` (${setting.replace(/^mittrCoder\./, '')})` : ''}.`);
		},
	};
}

/** What is missing, in words, the same for every host: the variable to set, or the setting and the file to edit. */
export function describeSetupIssue(issue: SetupIssue, data: ConfigData, configFile: string): string {
	switch (issue.kind) {
		case 'missing_key':
			return `No API key for ${issue.provider}. Set ${keyVariable(issue.provider, data)} in your environment.`;
		case 'not_signed_in':
			return 'Signing in to Mittr is available in the editor only.';
		case 'missing_model':
			return `No model is set. Use --model NAME, or set "model" in ${configFile}.`;
		case 'missing_base_url':
			return `Set ${issue.setting.replace(/^mittrCoder\./, '')} in ${configFile}.`;
	}
}
