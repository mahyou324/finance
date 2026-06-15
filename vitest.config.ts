import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  oxc: false,
  esbuild: {
    jsx: 'automatic',
  } as any,
  test: {
    testTimeout: 30000,
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/lib/__tests__/setup.ts'],
    exclude: ['node_modules/**', 'e2e/**', 'src/lib/__tests__/ai-engine.test.ts', 'src/lib/__tests__/fallback-provider.test.ts', 'src/lib/__tests__/financial-calculations.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/lib/**/*.ts', 'src/components/**/*.tsx'],
      exclude: ['src/lib/__tests__/**', 'src/components/ui/**', 'src/data/**'],
      thresholds: {
        statements: 85,
        branches: 80,
        functions: 85,
        lines: 85,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
