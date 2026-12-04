import { defineConfig } from "@playwright/test";

// Not 3000: that port is often taken by another local server, and reusing it would test the wrong app.
const PORT = 3210;
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

// One project and no `channel` here: the browser (msedge, then chrome) is chosen by the
// worker-scoped `browser` fixture in tests/fixtures.ts, so every scenario runs in one browser.
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  reporter: [["dot"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    launchOptions: { args: ["--mute-audio"] },
  },
  projects: [{ name: "console" }],
  webServer: [
    {
      command: `${npm} run dev -- --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
      timeout: 180_000,
      stdout: "ignore",
      stderr: "ignore",
    },
    {
      // The field chat route tests: one production build, two `next start` servers on 3101 and 3102
      // (the second without model variables), and a readiness port.
      command: "node tests/support/route-servers.mjs",
      port: 3103,
      reuseExistingServer: true,
      timeout: 600_000,
      stdout: "ignore",
      stderr: "ignore",
    },
  ],
});
