import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The page `mittr serve` serves: an HTML file and the same bundle with fixed names, written into the server package.
export default defineConfig({
	root: fileURLToPath(new URL('./src/web', import.meta.url)),
	plugins: [react()],
	build: {
		outDir: fileURLToPath(new URL('../../packages/server/web', import.meta.url)),
		emptyOutDir: true,
		cssCodeSplit: false,
		sourcemap: false,
		modulePreload: false,
		rollupOptions: {
			output: {
				entryFileNames: 'index.js',
				chunkFileNames: 'chunk-[name].js',
				assetFileNames: (asset) => (asset.names?.some((n) => n.endsWith('.css')) ? 'index.css' : 'asset-[name][extname]'),
			},
		},
	},
});
