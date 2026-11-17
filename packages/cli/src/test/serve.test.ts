import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { webPage } from '../serve';

suite('mittr serve: the web page', () => {
	test('a folder with index.html is served, and a missing one is explained in words', () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-web-'));
		try {
			assert.match(webPage(path.join(dir, 'nothing')).note ?? '', /web page is not built/);
			assert.strictEqual(webPage(path.join(dir, 'nothing')).staticDir, undefined);
			assert.match(webPage(dir).note ?? '', /not built/, 'an empty folder is not a built page');
			fs.writeFileSync(path.join(dir, 'index.html'), '<!DOCTYPE html>');
			assert.deepStrictEqual(webPage(dir), { staticDir: dir });
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
