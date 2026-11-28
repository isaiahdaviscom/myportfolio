// @ts-check
/**
 * Playwright smoke tests (plan 3.1).
 *
 * Runs against the production build in public/ (what visitors get), served by
 * scripts/serve.js. Build first: `npm run build:prod`, then `npm run test:e2e`.
 *
 * Browser: CI installs Playwright's Chromium. Locally, set PW_CHANNEL=msedge (or
 * chrome) to use an installed browser instead of downloading one.
 */
const { defineConfig, devices } = require('@playwright/test');

const PORT = Number(process.env.E2E_PORT || 4173);
const channel = process.env.PW_CHANNEL || undefined;

module.exports = defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // scripts/serve.js drops connections under many parallel browsers on Windows; CI uses its default.
  workers: process.env.CI ? undefined : 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } }
  ],
  webServer: {
    command: `node scripts/serve.js public ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});
