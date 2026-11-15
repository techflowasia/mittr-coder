/** What the tab is called when nothing is waiting. */
export const PANEL_TITLE = 'Mittr Code';

/** The notification shown when the assistant starts waiting while the tab is behind. */
export const WAITING_MESSAGE = 'Mittr Code is waiting for you.';

/** The tab title: the plain name, or the name with how many requests are waiting. */
export function waitingTitle(waiting: number): string {
	return waiting > 0 ? `${PANEL_TITLE} (${waiting})` : PANEL_TITLE;
}

/**
 * Whether to show the notification: only when something just started waiting (not for each further change)
 * and the user is not already looking at the tab.
 */
export function shouldNotify(previousWaiting: number, waiting: number, tabIsActive: boolean): boolean {
	return previousWaiting === 0 && waiting > 0 && !tabIsActive;
}
