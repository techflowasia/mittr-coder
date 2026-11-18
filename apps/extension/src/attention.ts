/** The notification shown when the assistant starts waiting while the chat is not visible, and the badge's tooltip. */
export const WAITING_MESSAGE = 'Mittr Code is waiting for you.';

/** What the Activity Bar icon shows: how many requests wait, or nothing. */
export function waitingBadge(waiting: number): { value: number; tooltip: string } | undefined {
	return waiting > 0 ? { value: waiting, tooltip: WAITING_MESSAGE } : undefined;
}

/**
 * Whether to show the notification: only when something just started waiting (not for each further change)
 * and the user is not already looking at the chat.
 */
export function shouldNotify(previousWaiting: number, waiting: number, chatIsVisible: boolean): boolean {
	return previousWaiting === 0 && waiting > 0 && !chatIsVisible;
}
