import * as assert from 'assert';
import * as vscode from 'vscode';

suite('history setting in the manifest', () => {
	test('mittrCoder.history.enabled is a boolean that is on by default and says what is and is not saved', () => {
		const extension = vscode.extensions.all.find((e) => e.packageJSON?.name === 'mittr-coder');
		const property = extension?.packageJSON.contributes.configuration.properties['mittrCoder.history.enabled'];
		assert.deepStrictEqual([property.type, property.default], ['boolean', true]);
		for (const phrase of [/outside your project, never in the repository/, /API keys are never saved/, /secret-looking files is not saved/, /4,000 characters/, /not trusted/, /deletes nothing/]) {
			assert.match(property.markdownDescription, phrase);
		}
	});
});
