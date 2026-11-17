import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/** A new random token: 32 random bytes, base64url. Held in memory only. */
export function createToken(): string {
	return randomBytes(32).toString('base64url');
}

const digest = (text: string): Buffer => createHash('sha256').update(text, 'utf8').digest();

/** Whether `given` is the token. Both sides are hashed first, so neither the length nor the content leaks through timing. */
export function tokenMatches(expected: string, given: string | undefined): boolean {
	if (given === undefined) {
		return false;
	}
	return timingSafeEqual(digest(expected), digest(given));
}

/** The token from an `Authorization: Bearer ...` header, or undefined. */
export function bearerOf(header: string | undefined): string | undefined {
	const match = header ? /^Bearer ([^\s]+)$/.exec(header) : null;
	return match ? match[1] : undefined;
}

export interface LimiterOptions {
	/** Failed attempts, within the window, that lock the API. */
	max?: number;
	windowMs?: number;
	now?: () => number;
}

/**
 * After `max` failed attempts within the window every API call is refused until the window has passed since the
 * last failure. A wrong token during the lock extends it, and a right token during the lock is refused too, so
 * guessing cannot go on. Memory is bounded: only the newest `max` failures are kept.
 */
export class AttemptLimiter {
	private failures: number[] = [];
	private lockedUntil = 0;
	private readonly max: number;
	private readonly windowMs: number;
	private readonly now: () => number;

	constructor(options: LimiterOptions = {}) {
		this.max = options.max ?? 10;
		this.windowMs = options.windowMs ?? 60_000;
		this.now = options.now ?? Date.now;
	}

	get locked(): boolean {
		return this.now() < this.lockedUntil;
	}

	recordFailure(): void {
		const now = this.now();
		this.failures = this.failures.filter((t) => now - t < this.windowMs);
		this.failures.push(now);
		if (this.failures.length > this.max) {
			this.failures.shift();
		}
		if (this.failures.length >= this.max) {
			this.lockedUntil = now + this.windowMs;
		}
	}

	/** How many failures are remembered, for tests of the bound. */
	get remembered(): number {
		return this.failures.length;
	}
}
