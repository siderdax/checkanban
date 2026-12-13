import { defineConfig, devices } from '@playwright/test'

// E2E runs its own app (3311), agent (2126) and mock LLM (4110) against .data/e2e.db.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:3311',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: [
    {
      command: 'node tests/integration/mock-openai-server.mjs',
      url: 'http://127.0.0.1:4110/v1/models',
      reuseExistingServer: true
    },
    {
      command: 'rm -f .data/e2e.db .data/e2e.db-wal .data/e2e.db-shm && pnpm agent:test',
      url: 'http://127.0.0.1:2126/ok',
      reuseExistingServer: true,
      timeout: 120_000
    },
    {
      // Production build: dev-mode dependency optimisation reloads pages mid-test.
      command: 'pnpm build && node .output/server/index.mjs',
      url: 'http://127.0.0.1:3311/api/health',
      reuseExistingServer: true,
      timeout: 300_000,
      env: {
        ...process.env,
        PORT: '3311',
        HOST: '127.0.0.1',
        NUXT_DATABASE_PATH: '.data/e2e.db',
        NUXT_AGENT_URL: 'http://127.0.0.1:2126',
        NUXT_AUTH_MOCK: 'true',
        NUXT_APP_SECRET: 'e2e-secret-0123456789abcdef0123456789abcdef'
      }
    }
  ],
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }]
})
