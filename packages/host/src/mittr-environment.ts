/**
 * The Mittr addresses a session may talk to. They are constants on purpose: the choice is a name (`prod`, `dev`,
 * `local`) that the user makes in their own settings, never a free address, so a workspace or a setting cannot send a
 * token to another host. `local` is the only plain-HTTP address and is a loopback address.
 */
export type MittrEnvironment = 'prod' | 'dev' | 'local';

export const MITTR_ENVIRONMENTS: readonly MittrEnvironment[] = ['prod', 'dev', 'local'];

export const MITTR_ORIGINS: Readonly<Record<MittrEnvironment, string>> = {
	prod: 'https://api.mittr.asia',
	dev: 'https://api-dev.mittr.asia',
	local: 'http://localhost:3000',
};

export const DEFAULT_MITTR_ENVIRONMENT: MittrEnvironment = 'prod';

/** A setting value as an environment. Anything that is not one of the names falls back to the default. */
export function parseMittrEnvironment(value: string | undefined): MittrEnvironment {
	return MITTR_ENVIRONMENTS.find((name) => name === value) ?? DEFAULT_MITTR_ENVIRONMENT;
}

/** The OpenAI-compatible gateway of an environment, for the adapter's base URL. */
export function mittrGatewayUrl(environment: MittrEnvironment): string {
	return `${MITTR_ORIGINS[environment]}/v1`;
}
