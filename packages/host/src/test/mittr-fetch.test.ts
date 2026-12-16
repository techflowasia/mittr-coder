import * as assert from 'assert';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { MITTR_ORIGINS } from '../mittr-environment';
import { mittrFetch } from '../mittr-fetch';

const client = 'mittr-coder/1.2.3';

async function listen(server: Server): Promise<string> {
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	const address = server.address();
	assert.ok(address && typeof address !== 'string');
	return `http://127.0.0.1:${address.port}`;
}

suite('Mittr API transport', () => {
	test('sets one identity without changing caller headers or losing cancellation', async () => {
		const headers = new Headers([['X-MITTR-client', 'old'], ['x-mittr-client', 'duplicate'], ['Accept', 'text/event-stream']]);
		const controller = new AbortController();
		for (const origin of Object.values(MITTR_ORIGINS)) {
			const request = mittrFetch(origin, client, async (_, init) => {
				const sent = new Headers(init?.headers);
				assert.strictEqual(sent.get('X-Mittr-Client'), client);
				assert.strictEqual(sent.get('accept'), 'text/event-stream');
				assert.strictEqual(init?.signal, controller.signal);
				assert.strictEqual(init?.method, 'PATCH');
				return new Response();
			});
			for (const path of ['/v1/new', '/desktop/new', '/auth/desktop/new']) {
				await request(origin + path, { headers, method: 'PATCH', signal: controller.signal });
			}
		}
		assert.strictEqual(headers.get('x-mittr-client'), 'old, duplicate');
	});

	test('rejects unexpected origins and paths before transport', async () => {
		const origin = MITTR_ORIGINS.prod;
		const request = mittrFetch(origin, client, async () => assert.fail('unexpected request'));
		for (const url of [`${origin}.example.org/v1/a`, `${origin}:8443/v1/a`, `${MITTR_ORIGINS.dev}/desktop/a`,
			`${origin}/v10/models`, `${origin}/other?/desktop/a`, `${origin}/v1/../other`]) {
			await assert.rejects(request(url), /Unexpected Mittr API destination/);
		}
	});

	test('a 307 never forwards the POST to another origin or the same origin', async () => {
		let forwarded = 0;
		const seen: string[][] = [];
		const target = createServer((_, res) => { forwarded++; res.end(); });
		const other = await listen(target);
		const source = createServer((req, res) => {
			if (req.url === '/v1/target') { forwarded++; res.end(); return; }
			seen.push(req.headersDistinct['x-mittr-client'] ?? []);
			res.writeHead(307, { location: (req.url === '/v1/cross' ? other : '') + '/v1/target' });
			res.end();
		});
		try {
			const origin = await listen(source);
			const request = mittrFetch(origin, client, fetch);
			for (const path of ['/v1/cross', '/v1/same']) {
				await assert.rejects(request(origin + path, {
					method: 'POST', headers: { authorization: 'Bearer dummy' }, body: 'dummy', redirect: 'follow',
				}), TypeError);
			}
			assert.deepStrictEqual(seen, [[client], [client]]);
			assert.strictEqual(forwarded, 0);
		} finally {
			source.close();
			target.close();
		}
	});
});
