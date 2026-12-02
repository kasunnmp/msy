/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // version-c/ is a separate project with its own config and dependencies.
    exclude: ['**/node_modules/**', 'version-c/**'],
  },
});
