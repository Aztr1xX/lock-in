import { defineConfig } from "@playwright/test";

// Click tests: the real app in a browser, played the way a student would. They run on the Vite dev
// server, which has the store and the round within reach (see the end of src/main.ts). Windows-only
// parts (the Guard, the camera, the sealed save) aren't there, so test those on a PC.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:5188", viewport: { width: 1280, height: 800 }, actionTimeout: 8_000, screenshot: "only-on-failure" },
  webServer: { command: "npx vite --port 5188 --host 127.0.0.1", url: "http://127.0.0.1:5188", reuseExistingServer: !process.env.CI },
});
