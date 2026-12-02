/// <reference types="vitest" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('.'),
  base: './',
  plugins: [react()],
  test: {
    root: here('.'),
    environment: 'jsdom',
    globals: true,
    setupFiles: [here('./src/test/setup.ts')],
  },
});
