import * as assert from 'assert';
import * as vscode from 'vscode';
import { AUTO_APPROVE_OFF } from '../auto-approve';
import { autoApproveSettings } from '../vscode-adapters';

suite('auto-approve settings in the manifest', () => {
	const properties = (): Record<string, { type?: string; default?: unknown; scope?: string; markdownDescription?: string; maxItems?: number }> => {
		const extension = vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder');
		return extension?.packageJSON.contributes.configuration.properties;
	};
	const keys = ['mittrCoder.autoApprove.editFile', 'mittrCoder.autoApprove.createFile', 'mittrCoder.autoApprove.commands'] as const;

	test('the three settings exist, are off or empty by default, and have the right types', () => {
		const p = properties();
		assert.deepStrictEqual([p[keys[0]].type, p[keys[0]].default], ['boolean', false]);
		assert.deepStrictEqual([p[keys[1]].type, p[keys[1]].default], ['boolean', false]);
		assert.deepStrictEqual([p[keys[2]].type, p[keys[2]].default, p[keys[2]].maxItems], ['array', [], 50]);
	});

	test('each has application scope, so the editor refuses it in a workspace or a folder', () => {
		const p = properties();
		for (const key of keys) {
			assert.strictEqual(p[key].scope, 'application', key);
		}
	});

	test('each description says what it does without asking, that only user settings count, that trust is needed, the limit, and (where code can run) the warning', () => {
		const p = properties();
		for (const key of keys) {
			const text = p[key].markdownDescription ?? '';
			assert.match(text, /without asking you first/, key);
			assert.match(text, /Only your own \(user\) settings count, never a workspace/, key);
			assert.match(text, /workspace you have not trusted/, key);
			assert.match(text, /at most 20 automatic approvals per message/, key);
		}
		assert.match(p[keys[0]].markdownDescription ?? '', /Warning: .*runs project code/);
		assert.match(p[keys[2]].markdownDescription ?? '', /Warning: .*runs whatever your project holds/);
		assert.match(p[keys[2]].markdownDescription ?? '', /any other entry is ignored/);
	});

	test('nothing is on in a fresh editor, and the adapter reads exactly that', () => {
		assert.deepStrictEqual(autoApproveSettings(), AUTO_APPROVE_OFF);
	});
});
