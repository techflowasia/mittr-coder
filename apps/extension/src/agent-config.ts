import { normalizeMaxSteps } from '@mittr/core';
import type { SettingsPort } from './ports';

/** The step limit for a turn: the `maxSteps` setting, or 25 when it is missing or not a whole number of at least 1. */
export function resolveMaxSteps(settings: SettingsPort): number {
	return normalizeMaxSteps(settings.getNumber('maxSteps'));
}

/** The context window used when the setting is missing or not valid, in tokens. */
export const DEFAULT_CONTEXT_WINDOW = 100_000;
/** The smallest context window the setting accepts, in tokens. */
export const MIN_CONTEXT_WINDOW = 4_000;

/** The context window in tokens: the `contextWindow` setting, or 100,000 when it is missing or not a whole number of at least 4,000. */
export function resolveContextWindow(settings: SettingsPort): number {
	const value = settings.getNumber('contextWindow');
	return value !== undefined && Number.isInteger(value) && value >= MIN_CONTEXT_WINDOW ? value : DEFAULT_CONTEXT_WINDOW;
}

export { TOOL_SYSTEM_PROMPT, systemPromptFor } from './modes';
