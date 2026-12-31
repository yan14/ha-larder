// 7.56 (#510): the online demo in the engine of Safari (WebKit) at the size of an iPhone, and in Chrome.
// Locally: npm install && npx playwright install webkit chromium && npm test
// LARDER_CHROME=/path/to/chrome uses an installed Chrome instead (then without WebKit).
import { defineConfig, devices } from "@playwright/test";

const chrome = process.env.LARDER_CHROME;
const PORT = 8790;
const iphone = devices["iPhone 15"];
const android = devices["Pixel 7"];

export default defineConfig({
  testDir: ".",
  timeout: 45000,
  expect: { timeout: 8000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 3 : 4,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  outputDir: "results",
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: "de-DE", timezoneId: "Europe/Berlin", serviceWorkers: "block", screenshot: "only-on-failure" },
  projects: [
    ...(chrome ? [] : [{ name: "iphone", use: { ...iphone } }]),
    { name: "android", use: { ...android, ...(chrome ? { launchOptions: { executablePath: chrome, args: ["--no-sandbox"] } } : {}) } },
  ],
  webServer: { command: `python3 -m http.server ${PORT} --bind 127.0.0.1 --directory ../..`, url: `http://127.0.0.1:${PORT}/docs/demo/dashboard.html`, reuseExistingServer: !process.env.CI, stdout: "ignore", stderr: "ignore" },
});
