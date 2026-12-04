// Operations behind the tools and the scripts: validate, create a job and run it in the background.
// The tools return the job at once; the scripts await `done` and stream the log.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PlainError, loadConfig, frameNames, clipNames, relativeToRoot } from "./config.mjs";
import { missingFor, killTree } from "./probe.mjs";
import { readBatchPrompt, closingParagraph } from "./prompts.mjs";
import { runCodex } from "./codex.mjs";
import { collectFrames } from "./frames.mjs";
import { registerHandler, framesFor } from "./tools.mjs";
import { publish } from "./publish.mjs";
import { Sources } from "./clips/source.mjs";
import { Osd } from "./clips/osd.mjs";
import { buildClip } from "./clips/encode.mjs";
import { buildGif } from "./clips/gif.mjs";
import { contentHash, readManifest, writeManifest } from "./clips/manifest.mjs";

const list = (names) => names.join(", ");

/** Run the body of a job in the background and settle the job state, whatever happens. */
function launch(job, body) {
  const done = (async () => {
    try {
      await body();
    } catch (error) {
      const reason = error instanceof PlainError ? error.message : `Unexpected error: ${error?.message ?? error}`;
      job.log(reason);
      job.fail(reason);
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

// ---------------------------------------------------------------------------------------------
// build_clips

/** Validate a build_clips call and start the job. Returns { job, done }. */
export async function startBuildClips(ctx, args = {}) {
  const config = loadConfig(ctx.configPath);
  const gifName = config.referenceGif.name;
  const valid = [...clipNames(config), gifName];

  let requested = [];
  if (args.clips !== undefined && args.clips !== null) {
    if (!Array.isArray(args.clips) || args.clips.some((name) => typeof name !== "string")) {
      throw new PlainError(`The argument "clips" must be a list of clip names. Valid clips: ${list(valid)}.`);
    }
    requested = args.clips;
  }
  for (const name of requested) {
    if (!valid.includes(name)) throw new PlainError(`Unknown clip "${name}". Valid clips: ${list(valid)}.`);
  }
  const full = requested.length === 0;
  const wanted = full ? valid : valid.filter((name) => requested.includes(name));
  const clips = wanted.filter((name) => name !== gifName);
  const withGif = wanted.includes(gifName);

  const running = ctx.registry.runningError();
  if (running) throw new PlainError(running);

  // frames at 1280x720
  const needs = new Map();
  for (const name of wanted) {
    for (const frame of framesFor(config, name)) needs.set(frame, [...(needs.get(frame) ?? []), name]);
  }
  const problems = await Sources.problems(config, [...needs.keys()]);
  if (problems.length > 0) {
    const items = problems.map((problem) => `${problem.name} (needed by ${list(needs.get(problem.name))})`);
    const sizes = problems.filter((problem) => problem.wrongSize).map((problem) => problem.text);
    throw new PlainError([`Missing frames: ${items.join(", ")}. Generate them with generate_frames first.`, ...sizes].join(" "));
  }
  for (const file of [config.abs.fontRegular, config.abs.fontBold]) {
    if (!fs.existsSync(file)) throw new PlainError(`Font file missing: ${file}.`);
  }
  const missingTools = await missingFor(["ffmpeg", "ffprobe"], ctx.env);
  if (missingTools.length > 0) throw new PlainError(missingTools.join(" "));

  const job = ctx.registry.create("build_clips");
  return launch(job, async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "camera-clips-"));
    let child;
    const cleanup = () => {
      killTree(child);
      fs.rmSync(tempRoot, { recursive: true, force: true });
    };
    ctx.cleanups.add(cleanup);
    try {
      job.log(`Building ${list(wanted)} in ${tempRoot}.`);
      const osd = new Osd(config);
      await osd.check();
      const sources = new Sources(config);
      await sources.loadAll([...needs.keys()]);

      const written = [];
      const manifest = readManifest(config.abs.manifest, job);
      const order = (entries) => {
        const known = clipNames(config).filter((name) => entries[name]);
        const extra = Object.keys(entries).filter((name) => !clipNames(config).includes(name));
        return Object.fromEntries([...known, ...extra].map((name) => [name, entries[name]]));
      };
      for (const clip of clips) {
        const result = await buildClip({
          job,
          config,
          sources,
          osd,
          clip,
          tempRoot,
          onChild: (spawned) => {
            child = spawned;
          },
        });
        if (!result.ok) {
          job.fail(result.reason);
          return;
        }
        const target = path.join(config.abs.clipFolder, `${clip}.mp4`);
        const v = contentHash(result.file);
        publish(result.file, target, job.id);
        manifest[clip] = { durationMs: result.durationMs, v };
        writeManifest(config.abs.manifest, order(manifest), job.id);
        written.push(relativeToRoot(config, target));
        job.log(`Wrote ${relativeToRoot(config, target)} (${result.durationMs} ms, v ${v}).`);
      }
      if (clips.length > 0) {
        if (full) {
          // a full build leaves exactly the ten entries of the config
          for (const name of Object.keys(manifest)) if (!clipNames(config).includes(name)) delete manifest[name];
          writeManifest(config.abs.manifest, order(manifest), job.id);
        }
        written.push(relativeToRoot(config, config.abs.manifest));
      }
      if (withGif) {
        const temp = path.join(tempRoot, config.referenceGif.file);
        await buildGif({ job, config, sources, osd, output: temp });
        const target = path.join(config.abs.clipFolder, config.referenceGif.file);
        publish(temp, target, job.id);
        written.push(relativeToRoot(config, target));
        job.log(`Wrote ${relativeToRoot(config, target)}.`);
      }
      job.succeed(written);
    } finally {
      ctx.cleanups.delete(cleanup);
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });
}

registerHandler("build_clips", async (ctx, args) => started((await startBuildClips(ctx, args)).job));

