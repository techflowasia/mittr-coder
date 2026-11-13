import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The bundle ships inside the extension and is loaded by fixed file names (no hashes).
export default defineConfig({
	plugins: [react()],
	build: {
		outDir: '../extension/dist/webview',
		emptyOutDir: true,
		cssCodeSplit: false,
		sourcemap: false,
		rollupOptions: {
			input: 'src/main.tsx',
			output: {
				entryFileNames: 'index.js',
				chunkFileNames: 'chunk-[name].js',
				assetFileNames: (asset) => (asset.names?.some((n) => n.endsWith('.css')) ? 'index.css' : 'asset-[name][extname]'),
			},
		},
	},
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['./src/test-setup.ts'],
		include: ['src/**/*.test.{ts,tsx}'],
	},
});
