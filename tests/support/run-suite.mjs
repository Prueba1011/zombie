// Runs the behavior suite as two Playwright invocations, because the worker count is set per run:
//   1. the "console" project with 4 workers;
//   2. the "tools" project (camera MCP tools, field chat route) with 1 worker.
// `node tests/support/run-suite.mjs core` runs only the @core scenarios; `full` runs everything.
// The exit code is non-zero when either run fails; the second run always happens.
import { spawnSync } from "node:child_process";

const mode = process.argv[2] === "full" ? "full" : "core";
const extra = process.argv.slice(3);
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const grep = mode === "core" ? ["--grep", "@core"] : [];

function run(project, workers) {
  const result = spawnSync(
    npx,
    ["playwright", "test", `--project=${project}`, ...grep, `--workers=${workers}`, ...extra],
    { stdio: "inherit", shell: process.platform === "win32" },
  );
  return result.status ?? 1;
}

const consoleStatus = run("console", 4);
const toolsStatus = run("tools", 1);
process.exit(consoleStatus !== 0 || toolsStatus !== 0 ? 1 : 0);
