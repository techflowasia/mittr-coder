import * as assert from 'node:assert';
import { test } from 'node:test';
import { isSecretFileName } from './secret';

test('names that suggest secrets are recognized, in any folder and with either separator', () => {
	for (const name of ['.env', '.env.local', 'server.pem', 'tls.key', 'id_rsa', 'id_ed25519.pub', 'cert.p12', '.netrc', 'a/b/.env.production', 'C:\\proj\\.env', 'DEPLOY/SERVER.PEM']) {
		assert.strictEqual(isSecretFileName(name), true, name);
	}
});

test('names that merely look similar are not treated as secrets', () => {
	for (const name of ['environment.ts', 'keyboard.ts', 'env.md', 'src/app.ts', 'monkey.tsx', '.environment', 'dotenv.d.ts', 'README.md']) {
		assert.strictEqual(isSecretFileName(name), false, name);
	}
});

test('only the file name counts, not the folders above it', () => {
	assert.strictEqual(isSecretFileName('keys/readme.md'), false);
	assert.strictEqual(isSecretFileName('.env/config.json'), false);
});
