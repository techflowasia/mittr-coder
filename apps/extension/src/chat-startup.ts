/** Reveals the chat on every activation. Nothing is remembered between activations, so an earlier marker cannot suppress it. */
export async function introduceChat(open: () => Promise<void>): Promise<void> {
	await open();
}

export interface StartupSteps {
	/** Finishes restoring an interrupted approval. It must not reveal the chat. */
	restore: () => Promise<void>;
	/** Reveals the existing chat view. */
	open: () => Promise<void>;
	/** Tells the person something went wrong. It must not throw. */
	warn: (message: string) => void;
	/** Writes the cause to the log. */
	log: (message: string, error: unknown) => void;
}

/**
 * What runs once per activation: the recovery check first, then the one reveal. A failed check is reported and the
 * chat is still revealed; a failed reveal is reported and not retried until the next activation.
 */
export async function startChat(steps: StartupSteps): Promise<void> {
	try {
		await steps.restore();
	} catch (error) {
		steps.log('Mittr Code could not restore interrupted file approvals', error);
		steps.warn('Could not restore interrupted file approvals. No recovered tool was executed.');
	}
	try {
		await introduceChat(steps.open);
	} catch (error) {
		steps.log('Mittr Code could not open its startup chat view', error);
		steps.warn('Mittr Code could not open chat. Run "Mittr Code: Open Chat" to try again.');
	}
}
