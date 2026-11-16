import typescriptEslint from "typescript-eslint";

export default [{
    files: ["**/*.ts", "**/*.tsx"],
}, {
    plugins: {
        "@typescript-eslint": typescriptEslint.plugin,
    },

    languageOptions: {
        parser: typescriptEslint.parser,
        ecmaVersion: 2022,
        sourceType: "module",
        parserOptions: { ecmaFeatures: { jsx: true } },
    },

    rules: {
        "@typescript-eslint/naming-convention": ["warn", {
            selector: "import",
            format: ["camelCase", "PascalCase"],
        }],

        curly: "warn",
        eqeqeq: "warn",
        "no-throw-literal": "warn",
        semi: "warn",
    },
}, {
    // The host package must stay usable without an editor: no `vscode` anywhere in it.
    files: ["packages/host/src/**/*.ts"],
    rules: {
        "no-restricted-imports": ["error", { patterns: [{ group: ["vscode", "vscode/*"], message: "packages/host must not import vscode; keep editor code in apps/extension." }] }],
    },
}, {
    // Only the node layer may use Node built-ins, so the rest can be used by a host that supplies its own adapters.
    files: ["packages/host/src/**/*.ts"],
    ignores: ["packages/host/src/node/**", "packages/host/src/test/**"],
    rules: {
        "no-restricted-imports": ["error", { patterns: [
            { group: ["vscode", "vscode/*"], message: "packages/host must not import vscode; keep editor code in apps/extension." },
            { group: ["node:*", "fs", "fs/*", "path", "path/*", "os", "child_process", "string_decoder", "module", "crypto", "stream", "net", "http", "https", "url", "util"], message: "Node built-ins belong in packages/host/src/node." },
        ] }],
    },
}];
