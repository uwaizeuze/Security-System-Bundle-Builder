import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/domain/{pricing,store,persistence,selection}.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: {
        statements: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
})
