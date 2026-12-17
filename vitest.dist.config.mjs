import { defineConfig } from 'vitest/config';

// Runs against the built files in dist/ (npm run build first).
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['test/dist.test.*'],
    exclude: ['**/node_modules/**'],
    setupFiles: ['test/setup.js'],
  },
});
