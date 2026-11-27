import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base relativa: permite servir la app desde cualquier carpeta (GitHub Pages, servidor local, USB).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/katex')) return 'katex';
          if (id.includes('node_modules/react')) return 'react';
          return undefined;
        },
      },
    },
  },
  worker: { format: 'es' },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as any);
