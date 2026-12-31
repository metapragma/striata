import { defineConfig, devices } from "@playwright/test";

const CI = Boolean(process.env.CI);
const PORT = Number(process.env.E2E_PORT ?? 4173);
const BASE_URL = `http://127.0.0.1:${PORT}`;
/** Safari, and every browser on an iPhone or an iPad, has the engine WebKit. */
const SAFARI = process.env.E2E_ENGINE === "webkit";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  // WebGL without a graphics card uses the processor, so few workers.
  workers: CI ? 2 : 3,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: process.env.PW_TRACE ? "on" : "off",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    SAFARI
      ? {
          name: "webkit",
          use: {
            ...devices["Desktop Safari"],
            viewport: { width: 1280, height: 900 },
            deviceScaleFactor: 1,
          },
        }
      : {
          name: "chromium",
          testIgnore: "engines.spec.ts",
          use: {
            ...devices["Desktop Chrome"],
            viewport: { width: 1280, height: 900 },
            deviceScaleFactor: 1,
            // Set PW_CHROMIUM_PATH to use a Chromium that is installed already.
            // No graphics flags: Playwright starts Chromium with software WebGL.
            launchOptions: process.env.PW_CHROMIUM_PATH
              ? { executablePath: process.env.PW_CHROMIUM_PATH }
              : {},
          },
        },
  ],
  webServer: {
    // The tests run against the production build.
    command: `pnpm exec vite build && pnpm exec vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    // Always start a new server, because the command above also makes the build.
    // A server from before would show an old build. A busy port stops the run with an error.
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "ignore",
    stderr: "pipe",
    // With this signal, Vite removes its lock file when it stops.
    gracefulShutdown: { signal: "SIGINT", timeout: 2000 },
  },
});
