import { defineConfig, devices } from '@playwright/test';

// T134: the release gate's browser tests, against the running local stack (infra/local). Not part of `pnpm test`: run
// `pnpm e2e`, which makes the accounts and starts Playwright's pinned image on the edge's network (e2e/run.sh). Named
// `*.e2e.ts` so vitest's default pattern never picks them up.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'e2e-results',
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
