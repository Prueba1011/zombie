// Starts the two servers that the field chat route tests run against, and opens a readiness port.
//
// It builds the app once, then starts two `next start` instances of that build:
//   3411  MODEL_URL points to the stand-in provider (port 3100), with a dummy key and model name
//   3412  the three variables are empty, so the route answers 503
// All three variables are set explicitly in both child processes, so the values of `.env.local`
// are never read by a test: a variable of the process wins over a file, and an empty value counts as set.
//
// `next start` is used and not `next dev`, because two `next dev` processes on one project are blocked
// by the dev lock, and each instance needs its own environment.
//
// The ports and values below are the same as in tests/support/route-config.ts.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

const READY_PORT = 3413;
const CONFIGURED_PORT = 3411;
const UNCONFIGURED_PORT = 3412;
const PROVIDER = { url: "http://127.0.0.1:3100", key: "dummy-key-9f3a7c21", name: "dummy-model" };

const children = [];

function stopAll() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}
process.on("exit", stopAll);
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));

function run(args, env) {
  return spawn(process.execPath, [nextBin, ...args], {
    cwd: root,
    env: { ...process.env, ...env, NODE_ENV: "production", NEXT_DIST_DIR: ".next-route" },
    stdio: "ignore",
    windowsHide: true,
  });
}

function build() {
  return new Promise((resolve, reject) => {
    const child = run(["build"], {});
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`next build ended with code ${code}`))));
    child.on("error", reject);
  });
}

async function waitFor(port) {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try {
      // A GET is answered with 405 and is not counted by the rate limiter.
      const response = await fetch(`http://127.0.0.1:${port}/api/field-chat`);
      if (response.status === 405) return;
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The server on port ${port} did not start.`);
}

await build();

const configured = run(["start", "-p", String(CONFIGURED_PORT)], {
  MODEL_URL: PROVIDER.url,
  MODEL_API_KEY: PROVIDER.key,
  MODEL_NAME: PROVIDER.name,
});
const unconfigured = run(["start", "-p", String(UNCONFIGURED_PORT)], {
  MODEL_URL: "",
  MODEL_API_KEY: "",
  MODEL_NAME: "",
});
children.push(configured, unconfigured);

await Promise.all([waitFor(CONFIGURED_PORT), waitFor(UNCONFIGURED_PORT)]);

// Playwright waits for this port before it starts the tests.
net.createServer().listen(READY_PORT, "127.0.0.1");
