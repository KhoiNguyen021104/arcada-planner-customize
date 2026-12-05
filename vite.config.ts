import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `vite` / `vite build`          → demo app (index.html + demo/)
// `vite build --mode lib`         → npm package in dist/
export default defineConfig(({ mode }) => {
  if (mode !== 'lib') {
    return {
      plugins: [react()],
      build: { outDir: 'demo-dist' },
    };
  }
  return {
    plugins: [react()],
    build: {
      outDir: 'dist',
      emptyOutDir: false, // tsc writes the .d.ts files into dist/types first
      copyPublicDir: false,
      sourcemap: true,
      lib: {
        entry: 'src/index.ts',
        formats: ['es', 'cjs'],
        fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
      },
      rollupOptions: {
        // Shared with the host app: never bundle a second React / Konva.
        external: [
          'react', 'react-dom', 'react-dom/client', 'react/jsx-runtime',
          'konva', /^konva\//, 'react-konva', 'zustand', /^zustand\//,
        ],
      },
    },
  };
});
