import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['apps/**/*.test.tsx', 'apps/**/*.test.ts', 'packages/**/*.test.ts'],
    restoreMocks: true,
  },
});
