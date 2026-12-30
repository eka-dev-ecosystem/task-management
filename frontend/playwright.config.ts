import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    permissions: ['clipboard-read', 'clipboard-write']
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: 'go run ./cmd/server',
          cwd: '../backend',
          url: 'http://127.0.0.1:3000/health',
          reuseExistingServer: true,
          timeout: 90_000,
          env: {
            ...process.env,
            OTEL_ENABLED: 'false',
            SERVER_PORT: '3000',
            CORS_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173'
          }
        },
        {
          command: 'npm run dev -- --host 127.0.0.1 --port 5173',
          url: 'http://127.0.0.1:5173/login',
          reuseExistingServer: true,
          timeout: 30_000
        }
      ]
})
