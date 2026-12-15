import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e/tests',
  testMatch: 'extension.spec.ts',
  workers: 1,
  reporter: [['list']],
  timeout: 60_000,
})
