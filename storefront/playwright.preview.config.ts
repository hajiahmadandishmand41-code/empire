import { defineConfig } from "@playwright/test";

// Separate from the Docker-backed journeys. Only launch our own keyless
// development server if a preview URL hasn't been supplied.
const baseURL = process.env.PREVIEW_BASE_URL || "http://127.0.0.1:3001";
export default defineConfig({
  testDir: "./tests/preview",
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  webServer: process.env.PREVIEW_BASE_URL ? undefined : {
    command: "npm run dev -- --hostname 0.0.0.0 --port 3001",
    env: { NEXT_PUBLIC_SPREE_PUBLISHABLE_KEY: "", NEXT_TELEMETRY_DISABLED: "1" },
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: {
    baseURL,
    locale: "fa-AF",
    actionTimeout: 10_000,
    contextOptions: { reducedMotion: "reduce" },
    screenshot: "only-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
});
