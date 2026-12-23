import { defineConfig, devices } from "@playwright/test";

// E2E tests run against an already running app (pnpm build && pnpm start).
// Base URL can be overridden with E2E_BASE_URL.
export default defineConfig({
  testDir: ".",
  outputDir: "./.output/artifacts",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "./.output/report.json" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
