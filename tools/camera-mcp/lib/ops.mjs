// Operations behind the tools and the scripts: validate, create a job and run it in the background.
// The tools return the job at once; the scripts await `done` and stream the log.
import fs from "node:fs";
import path from "node:path";
import { PlainError, loadConfig, frameNames } from "./config.mjs";
import { missingFor } from "./probe.mjs";
import { readBatchPrompt, closingParagraph } from "./prompts.mjs";
import { runCodex } from "./codex.mjs";
import { collectFrames } from "./frames.mjs";
import { registerHandler } from "./tools.mjs";

const list = (names) => names.join(", ");

/** Run the body of a job in the background and settle the job state, whatever happens. */
function launch(job, body) {
  const done = (async () => {
    try {
      await body();
    } catch (error) {
      job.log(`Unexpected error: ${error?.message ?? error}`);
      job.fail(`Unexpected error: ${error?.message ?? error}`);
    }
  })();
  return { job, done };
}

// ---------------------------------------------------------------------------------------------
// generate_frames

function parseBatch(batch) {
  if (typeof batch === "number" && Number.isInteger(batch) && batch >= 1 && batch <= 3) return batch;
  if (typeof batch === "string" && /^[123]$/.test(batch.trim())) return Number(batch.trim());
  throw new PlainError(`Unknown batch "${batch}". Valid batches are 1, 2 and 3.`);
}

/** Validate a generate_frames call and start the job. Returns { job, done }. */
export async function startGenerateFrames(ctx, args = {}) {
  const config = loadConfig(ctx.configPath);
  const batch = parseBatch(args.batch);
  const batchFrames = config.frames.filter((frame) => frame.batch === batch).map((frame) => frame.name);

  let names = [];
  if (args.names !== undefined && args.names !== null) {
    if (!Array.isArray(args.names) || args.names.some((name) => typeof name !== "string")) {
      throw new PlainError(`The argument "names" must be a list of frame names. Frames of batch ${batch}: ${list(batchFrames)}.`);
    }
    names = [...new Set(args.names)];
  }
  for (const name of names) {
    if (!frameNames(config).includes(name)) throw new PlainError(`Unknown frame "${name}". Frames of batch ${batch}: ${list(batchFrames)}.`);
    if (!batchFrames.includes(name)) {
      throw new PlainError(`Frame "${name}" does not belong to batch ${batch}. Batch ${batch} holds: ${list(batchFrames)}.`);
    }
  }

  const running = ctx.registry.runningError();
  if (running) throw new PlainError(running);

  const prompt = readBatchPrompt(config, batch);
  const inputNames = config.batches[String(batch)]?.inputFrames ?? [];
  if (names.length === 0 && inputNames.length > 0) {
    const missing = inputNames.filter((name) => !fs.existsSync(path.join(config.abs.frameFolder, `${name}.png`)));
    if (missing.length > 0) {
      const byBatch = new Map();
      for (const name of missing) {
        const made = config.frames.find((frame) => frame.name === name).batch;
        byBatch.set(made, [...(byBatch.get(made) ?? []), name]);
      }
      const groups = [...byBatch].map(([made, group]) => `${list(group)} (made by batch ${made})`).join(", ");
      throw new PlainError(`Batch ${batch} needs these frames first: ${groups}. Run generate_frames for that batch first.`);
    }
  }

  const missingTools = await missingFor(["codex"], ctx.env);
  if (missingTools.length > 0) throw new PlainError(missingTools.join(" "));

  const targets = names.length > 0 ? names : batchFrames;
  const copyNames = names.length > 0 ? [...new Set([...inputNames, ...names])] : inputNames;
  const fullPrompt = names.length > 0 ? `${prompt}\n\n${closingParagraph(names)}` : prompt;

  const job = ctx.registry.create("generate_frames");
  return launch(job, async () => {
    job.log(`Batch ${batch}: generating ${list(targets)}.`);
    const outcome = await runCodex({ job, ctx, config, prompt: fullPrompt, copyNames });
    if (!outcome.ok) {
      job.log(outcome.reason);
      job.fail(outcome.reason);
      return;
    }
    const { written, missing } = await collectFrames({ job, config, names: targets, jobStart: outcome.jobStart });
    if (missing.length > 0) {
      job.fail(`No result image for ${list(missing)}. The earlier files were left unchanged.`);
      return;
    }
    job.succeed(written);
  });
}

const started = (job) => ({ jobId: job.id, kind: job.kind, state: job.state });

registerHandler("generate_frames", async (ctx, args) => started((await startGenerateFrames(ctx, args)).job));

