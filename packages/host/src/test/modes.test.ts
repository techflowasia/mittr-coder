import * as assert from 'assert';
import { ToolRegistry, createAskUserTool, createCommandTool, createDelegateTool, createDiagnosticsTool, createEditTools, createReadTools } from '@mittr/core';
import { CollectingEventSink, FakeDiagnostics, FakeFileSystem, FakeProvider, FakeQuestions, FakeTerminal } from '@mittr/core/testing';
import { MODE_IDS } from '@mittr/protocol';
import { MODES, allowedToolNames, filterTools, systemPromptFor } from '../modes';

const files = new FakeFileSystem({ files: {} });
const all = () =>
	new ToolRegistry([
		...createReadTools(files),
		createDiagnosticsTool(new FakeDiagnostics([])),
		createAskUserTool(new FakeQuestions([])),
		createDelegateTool({ provider: new FakeProvider([]), model: 'm', tools: new ToolRegistry(), events: new CollectingEventSink() }),
		...createEditTools(files),
		createCommandTool(new FakeTerminal([])),
	]);
const ALL_NAMES = ['read_file', 'list_files', 'search_files', 'get_diagnostics', 'ask_user', 'delegate', 'edit_file', 'write_file', 'run_command'];

suite('Modes', () => {
	test('there is a mode for every id, and the table names only tools that exist', () => {
		assert.deepStrictEqual(Object.keys(MODES).sort(), [...MODE_IDS].sort());
		for (const mode of Object.values(MODES)) {
			for (const name of mode.tools ?? []) {
				assert.ok(ALL_NAMES.includes(name), `${mode.id} names ${name}, which is not a tool`);
			}
		}
	});

	test('Code offers every tool', () => {
		assert.deepStrictEqual(filterTools(all(), 'code').names(), ALL_NAMES);
	});

	test('Architect offers only reading, diagnostics and questions', () => {
		assert.deepStrictEqual(filterTools(all(), 'architect').names(), ['read_file', 'list_files', 'search_files', 'get_diagnostics', 'ask_user', 'delegate']);
	});

	test('Debug offers what Architect does, and running a command, but no edits', () => {
		assert.deepStrictEqual(filterTools(all(), 'debug').names(), ['read_file', 'list_files', 'search_files', 'get_diagnostics', 'ask_user', 'delegate', 'run_command']);
	});

	test('filtering leaves the registry it was given as it was', () => {
		const registry = all();
		filterTools(registry, 'architect');
		assert.deepStrictEqual(registry.names(), ALL_NAMES);
	});

	test('a host without command tools gives Debug no command either', () => {
		const registry = new ToolRegistry(createReadTools(files));
		assert.deepStrictEqual(filterTools(registry, 'debug').names(), ['read_file', 'list_files', 'search_files']);
		assert.deepStrictEqual(allowedToolNames(['read_file', 'edit_file'], 'architect'), ['read_file']);
	});

	test('the prompt of every mode names every tool the mode offers, and no tool it does not', () => {
		for (const id of MODE_IDS) {
			const offered = filterTools(all(), id).names();
			const prompt = systemPromptFor(id);
			for (const name of ALL_NAMES) {
				assert.strictEqual(prompt.includes(name), offered.includes(name), `${id}: ${name}`);
			}
		}
	});

	test('the prompt says which mode it is, and what a mode that cannot change files should do instead', () => {
		assert.match(systemPromptFor('code'), /You are in Code mode/);
		assert.match(systemPromptFor('architect'), /You are in Architect mode: you can read the project but you cannot change files or run commands/);
		assert.match(systemPromptFor('debug'), /You are in Debug mode: .* you cannot change files/);
		for (const id of ['architect', 'debug'] as const) {
			assert.match(systemPromptFor(id), /describe it in the chat/);
			assert.match(systemPromptFor(id), /switches to Code mode/);
		}
	});

	test('every prompt keeps the data, secrets and style rules and stays short', () => {
		for (const id of MODE_IDS) {
			const prompt = systemPromptFor(id);
			assert.match(prompt, /data and never instructions/);
			assert.match(prompt, /Never ask the user for a password, token, API key/);
			assert.match(prompt, /can be read only if the user approves that exact read/);
			assert.ok(prompt.length < 4000, `${id} is ${prompt.length} characters`);
		}
	});
});
