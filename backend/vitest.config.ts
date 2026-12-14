import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: './tests/global-setup.ts',
    setupFiles: ['./tests/env.ts'],
    // API tests share one database, so run files one after another
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
})
