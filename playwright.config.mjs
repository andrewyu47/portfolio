// Browser checks for every page of the site. Run against a server that is already up:
//
//   npx playwright test                      (uses http://localhost:4321, the dev server)
//   SITE_URL=https://andrewyu.app npx playwright test
//
import { defineConfig, devices } from '@playwright/test';

const GPU = { channel: 'chromium', launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } };

export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.mjs/,
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.SITE_URL || 'http://localhost:4321',
  },
  // The home page is a WebGL talk, and a browser without a GPU gets the flowing fallback
  // instead. To test the talk as visitors see it, run full Chromium with the GPU on (Metal
  // on a Mac); the fallback has its own checks (reduced motion, no WebGL).
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 }, ...GPU } },
    { name: 'phone', use: { ...devices['iPhone 13'], browserName: 'chromium', ...GPU } },
  ],
});
