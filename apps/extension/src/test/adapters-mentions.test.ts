import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { WorkspaceFileLister, diagnosticsAdapter, excludeGlob } from '../vscode-adapters';

suite('diagnosticsAdapter (what the editor reports)', () => {
	let dir: string;
	let outside: string;
	let collection: vscode.DiagnosticCollection;
	setup(() => {
		dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-diag-')));
		outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mittr-diag-out-')));
		fs.mkdirSync(path.join(dir, 'src'));
		fs.writeFileSync(path.join(dir, 'src', 'app.ts'), 'const a: number = "x";\n');
		fs.writeFileSync(path.join(dir, 'other.ts'), 'x\n');
		fs.writeFileSync(path.join(outside, 'elsewhere.ts'), 'x\n');
		collection = vscode.languages.createDiagnosticCollection('mittr-test');
	});
	teardown(() => {
		collection.dispose();
		fs.rmSync(dir, { recursive: true, force: true });
		fs.rmSync(outside, { recursive: true, force: true });
	});
	const at = (...parts: string[]) => vscode.Uri.file(path.join(dir, ...parts));
	const diag = (line: number, character: number, message: string, severity: vscode.DiagnosticSeverity, source?: string, code?: string | number | { value: string | number; target: vscode.Uri }) => {
		const d = new vscode.Diagnostic(new vscode.Range(line, character, line, character + 1), message, severity);
		d.source = source;
		d.code = code;
		return d;
	};

	test('one file: path, 1-based position, severity, message, source, and code', async () => {
		collection.set(at('src', 'app.ts'), [diag(2, 4, "Type 'string' is not assignable to type 'number'.", vscode.DiagnosticSeverity.Error, 'ts', 2322)]);
		const items = await diagnosticsAdapter(() => dir).get({ path: 'src/app.ts' });
		assert.deepStrictEqual(items, [{ path: 'src/app.ts', line: 3, column: 5, severity: 'error', message: "Type 'string' is not assignable to type 'number'.", source: 'ts', code: '2322' }]);
	});

	test('all four severities are converted, and a code that is an object uses its value', async () => {
		collection.set(at('src', 'app.ts'), [
			diag(0, 0, 'e', vscode.DiagnosticSeverity.Error),
			diag(1, 0, 'w', vscode.DiagnosticSeverity.Warning),
			diag(2, 0, 'i', vscode.DiagnosticSeverity.Information),
			diag(3, 0, 'h', vscode.DiagnosticSeverity.Hint, 'lint', { value: 'no-unused', target: vscode.Uri.parse('https://example.com/rule') }),
		]);
		const items = await diagnosticsAdapter(() => dir).get({ path: 'src/app.ts' });
		assert.deepStrictEqual(items.map((i) => i.severity), ['error', 'warning', 'info', 'hint']);
		assert.strictEqual(items[3].code, 'no-unused');
		assert.strictEqual(items[0].source, undefined);
	});

	test('the whole workspace: files inside it are returned, and files outside it, and documents that are not files on disk, are not', async () => {
		collection.set([
			[at('src', 'app.ts'), [diag(0, 0, 'inside', vscode.DiagnosticSeverity.Error)]],
			[at('other.ts'), [diag(0, 0, 'also inside', vscode.DiagnosticSeverity.Warning)]],
			[vscode.Uri.file(path.join(outside, 'elsewhere.ts')), [diag(0, 0, 'outside the workspace', vscode.DiagnosticSeverity.Error)]],
			[vscode.Uri.parse('untitled:Untitled-1'), [diag(0, 0, 'an unsaved document', vscode.DiagnosticSeverity.Error)]],
			[vscode.Uri.parse('output:extension-output-x'), [diag(0, 0, 'an output panel', vscode.DiagnosticSeverity.Error)]],
		]);
		const items = (await diagnosticsAdapter(() => dir).get({})).filter((i) => ['inside', 'also inside', 'outside the workspace', 'an unsaved document', 'an output panel'].includes(i.message));
		assert.deepStrictEqual(items.map((i) => [i.path, i.message]).sort(), [['other.ts', 'also inside'], ['src/app.ts', 'inside']]);
	});

	test('a path outside the workspace gives nothing, and so does a workspace with no folder', async () => {
		collection.set(vscode.Uri.file(path.join(outside, 'elsewhere.ts')), [diag(0, 0, 'outside', vscode.DiagnosticSeverity.Error)]);
		assert.deepStrictEqual(await diagnosticsAdapter(() => dir).get({ path: '../' + path.basename(outside) + '/elsewhere.ts' }), []);
		assert.deepStrictEqual(await diagnosticsAdapter(() => undefined).get({}), []);
	});

	test('a problem over several lines carries its 1-based last line, and a one-line problem has none', async () => {
		const multi = new vscode.Diagnostic(new vscode.Range(4, 2, 7, 0), 'spans lines 5 to 8', vscode.DiagnosticSeverity.Error);
		collection.set(at('src', 'app.ts'), [multi, diag(1, 0, 'one line', vscode.DiagnosticSeverity.Warning)]);
		const items = await diagnosticsAdapter(() => dir).get({ path: 'src/app.ts' });
		assert.deepStrictEqual(items.map((i) => [i.message, i.line, i.endLine]), [['spans lines 5 to 8', 5, 8], ['one line', 2, undefined]]);
	});

	test('a file with no problems gives an empty list', async () => {
		assert.deepStrictEqual(await diagnosticsAdapter(() => dir).get({ path: 'other.ts' }), []);
	});
});

suite('the file picker scan', () => {
	test('the exclude always holds dependency and version-control folders, and adds what the editor excludes', () => {
		const glob = excludeGlob({ '**/.git': true, '**/dist': true, '**/keep': false, '': true }, { '**/*.log': true });
		for (const part of ['**/node_modules/**', '**/.git/**', '**/.git', '**/dist', '**/*.log']) {
			assert.ok(glob.includes(part), part);
		}
		assert.ok(!glob.includes('**/keep'), 'a setting turned off is not excluded');
		assert.ok(glob.startsWith('{') && glob.endsWith('}'));
	});

	test('with nothing set the exclude is just the two folders, and missing settings are fine', () => {
		assert.strictEqual(excludeGlob(undefined, undefined), '{**/node_modules/**,**/.git/**}');
	});

	test('with no folder open the lister offers nothing', async () => {
		assert.deepStrictEqual(await new WorkspaceFileLister(() => undefined).list(), { paths: [], incomplete: false });
	});
});
