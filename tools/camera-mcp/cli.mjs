// npm run frames -- <batch> [names...]   and   npm run clips -- [clip...]
// Both accept --config <path>. They run the same operations as the MCP tools, in the foreground.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PlainError, takeConfigArg, resolveConfigPath } from "./lib/config.mjs";
import { createContext, shutdown } from "./lib/tools.mjs";
import { startGenerateFrames, startBuildClips } from "./lib/ops.mjs";

const entryDir = path.dirname(fileURLToPath(import.meta.url));
const [command, ...rawArgs] = process.argv.slice(2);
const { configArg, rest } = takeConfigArg(rawArgs);

const USAGE = "Usage: npm run frames -- <batch: 1, 2 or 3> [frame names...]";

async function main() {
  if (command !== "frames" && command !== "clips") {
    console.error('Usage: node tools/camera-mcp/cli.mjs <frames|clips> [arguments] [--config <path>]');
    return 1;
  }
  if (command === "frames" && rest.length === 0) {
    console.error(USAGE);
    return 1;
  }
  const configPath = resolveConfigPath({ configArg, cwd: process.cwd(), entryDir });
  const ctx = createContext({ configPath });
  let started;
  try {
    started =
      command === "frames"
        ? await startGenerateFrames(ctx, { batch: rest[0], names: rest.slice(1) })
        : await startBuildClips(ctx, { clips: rest });
  } catch (error) {
    if (error instanceof PlainError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
  const { job, done } = started;
  const onSignal = () => {
    shutdown(ctx);
    process.exit(1);
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  for (const line of job.lines) console.log(line);
  job.onLine((line) => console.log(line));
  await done;
  if (job.state === "succeeded") {
    console.log("Written files:");
    for (const file of job.files) console.log(file);
    return 0;
  }
  console.error(job.reason ?? "The job failed.");
  return 1;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(`Unexpected error: ${error?.message ?? error}`);
    process.exitCode = 1;
  },
);
