import type { ProviderError } from '@mittr/core';
import { MODEL_WITHDRAWN_CODE } from './mittr-catalog';
import { MITTR_SIGN_IN_REQUIRED } from './mittr-session';

/** The text shown for a reply that the model's output limit cut short. A notice, not an error. */
export const CUT_OFF_NOTICE = 'The reply was cut off because it reached the model\u2019s output limit. Ask it to continue.';

/** Said by every host that has no sign-in (the terminal, `mittr serve`) when someone names the `mittr` provider. */
export const EDITOR_ONLY_NOTICE = 'Mittr sign-in is available in the editor only.';

export const NO_MODELS_NOTICE = 'Mittr has no models available for your account. Ask your Mittr administrator to enable one.';

function waitText(ms: number | undefined): string {
	if (ms === undefined || ms <= 0) {
		return '';
	}
	const minutes = Math.ceil(ms / 60_000);
	return minutes <= 1 ? ' Try again in about a minute.' : ` Try again in about ${minutes} minutes.`;
}

/**
 * What to say for the gateway's own error codes, in the host's words, so the chat is not left with a raw status.
 * Returns undefined for any other failure, which keeps the message the adapter built. The text never holds a token.
 */
export function describeGatewayFailure(error: ProviderError): string | undefined {
	switch (error.code) {
		case 'desktop_entitlement_required':
			return 'Your Mittr account is not enabled for Mittr Code. Ask your Mittr administrator to turn it on.';
		case 'llm_quota_exhausted':
			return `Your Mittr quota is used up for now.${waitText(error.retryAfterMs)}`;
		case MODEL_WITHDRAWN_CODE:
			return 'That model is no longer available to you. The list of models was refreshed; choose another one.';
		case MITTR_SIGN_IN_REQUIRED:
			return 'Sign in to Mittr to continue.';
		default:
			return undefined;
	}
}
