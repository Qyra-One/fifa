import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({ base: './', build: { outDir: 'docs', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000, rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), pad: resolve(import.meta.dirname, 'pad.html') } } }, server: { host: '127.0.0.1', port: 5173 }, test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 } } as any);
