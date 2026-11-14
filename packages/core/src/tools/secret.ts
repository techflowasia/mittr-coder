const SECRET_NAME = /^(\.env(\..*)?|\.netrc|id_(rsa|dsa|ecdsa|ed25519)(\..*)?|.*\.(pem|key|p12|pfx|crt|cer|jks|keystore))$/i;

/**
 * Whether a file name suggests secrets: environment files, SSH keys, certificates and key stores.
 * One rule for everything that could send a file to a model (editor context chips and the read tools).
 * Only the last path segment is looked at; both `/` and `\` separate segments.
 */
export function isSecretFileName(path: string): boolean {
	const base = path.split(/[\\/]/).pop() ?? path;
	return SECRET_NAME.test(base);
}
