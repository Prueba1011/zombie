import { defineConfig } from "@playwright/test";

// Not 3000: that port is often taken by another local server, and reusing it would test the wrong app.
const PORT = 3210;
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

// Two projects, because Playwright sets the worker count per run, not per project:
// - "console": the browser scenarios; they run with 4 workers.
// - "tools": the camera MCP tool tests and the field chat route tests; they share temp folders and
//   fixed local ports, so they run one at a time (fullyParallel false, 1 worker).
// `tests/support/run-suite.mjs` (the `test` and `test:full` scripts) runs the two projects one after
// the other with their own worker counts.
const TOOLS = /tests[\\/](camera|field-chat-route)[\\/].*\.spec\.ts$/;

// Each project starts only the servers it needs: pass `--project=console` or `--project=tools`.
const args = process.argv.join(" ");
const toolsOnly = args.includes("--project=tools") && !args.includes("--project=console");
const consoleOnly = args.includes("--project=console") && !args.includes("--project=tools");

const consoleServer = {
  // The first step frees the ports of a stale run. The `url` is polled with a GET of `/`, which also
  // compiles the page on demand before the first test starts.
  command: `node tests/support/free-ports.mjs ${PORT} && ${npm} run dev -- --port ${PORT}`,
  url: `http://localhost:${PORT}`,
  reuseExistingServer: false,
  timeout: 180_000,
  stdout: "ignore" as const,
  stderr: "ignore" as const,
};

const routeServers = {
  // The field chat route tests: one production build, two `next start` servers on 3411 and 3412
  // (the second without model variables), and a readiness port.
  command: "node tests/support/free-ports.mjs 3411 3412 3413 && node tests/support/route-servers.mjs",
  port: 3413,
  reuseExistingServer: false,
  timeout: 600_000,
  stdout: "ignore" as const,
  stderr: "ignore" as const,
};

// One browser for every scenario: the `browser` fixture in tests/fixtures.ts launches msedge, then chrome.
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
    trace: "retain-on-failure",
  },
  projects: [
    { name: "console", testIgnore: TOOLS },
    { name: "tools", testMatch: TOOLS, fullyParallel: false },
  ],
  webServer: toolsOnly ? [routeServers] : consoleOnly ? [consoleServer] : [consoleServer, routeServers],
});
