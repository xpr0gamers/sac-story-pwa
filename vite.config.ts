import path from 'node:path';
import { defineConfig } from 'vite';
import { injectManifest } from 'workbox-build';

export default defineConfig({
    root: path.resolve(__dirname, 'src'),
    publicDir: path.resolve(__dirname, 'public'),
    base: './', // ✅ use relative paths for all assets
    build: {
        rollupOptions: {
            input: {
                main: path.resolve(__dirname, 'src', 'index.html'),
                sw: path.resolve(__dirname, 'src', 'sw.ts'),
            },
            output: {
                dir: path.resolve(__dirname, 'dist'),
                entryFileNames: (chunk) => {
                    return chunk.name === 'sw' ? 'sw.js' : 'assets/[name].[hash].js';
                },
            },
        },
        sourcemap: true,
    },
    plugins: [
        {
            name: 'workbox-build',
            closeBundle: async () => {
                await injectManifest({
                    globDirectory: path.resolve(__dirname, 'dist'),
                    globPatterns: ['**/*.{html,js,css,png,svg,ico,webmanifest}'],
                    swSrc: path.resolve(__dirname, 'dist', 'sw.js'),
                    swDest: path.resolve(__dirname, 'dist', 'sw.js'),
                    dontCacheBustURLsMatching: /-[a-f0-9]{8}\./,
                });
            },
        },
    ],
});
