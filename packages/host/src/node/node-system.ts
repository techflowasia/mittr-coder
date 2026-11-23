import { createHash, randomBytes } from 'crypto';
import type { ClockPort, CryptoPort } from '../ports';

/** Random bytes and SHA-256 from Node's crypto, for PKCE. */
export const nodeCrypto: CryptoPort = {
	randomHex: (length) => randomBytes(length).toString('hex'),
	sha256Base64Url: (text) => createHash('sha256').update(text).digest('base64url'),
};

/** The real clock. */
export const systemClock: ClockPort = {
	now: () => Date.now(),
	sleep: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
};
