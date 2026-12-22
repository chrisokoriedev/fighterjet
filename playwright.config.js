import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: ['gameplay.spec.js','racing.spec.js','expansion.spec.js','fighter-controls.spec.js'],
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  webServer: {
    command: 'npm run dev -- --port 5174 --strictPort',
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});
