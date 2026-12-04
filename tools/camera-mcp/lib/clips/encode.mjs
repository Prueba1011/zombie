// Render a clip: finished frames -> output frames at 25 fps -> ffmpeg -> ffprobe.
import fs from "node:fs";
import path from "node:path";
import sharp from "../sharp.mjs";
import { run } from "../probe.mjs";
import { rngFor } from "./prng.mjs";
import { expandClip, renderBase, totalMs } from "./blocks.mjs";
import { finish } from "./finish.mjs";
import { OUT_WIDTH, OUT_HEIGHT } from "./source.mjs";

export const FRAME_MS = 40;

/** Which finished frame each output frame shows: the one whose display interval contains 40 ms * k. */
export function outputPlan(descriptors) {
  const total = totalMs(descriptors);
  const count = Math.max(1, Math.round(total / FRAME_MS));
  const starts = [];
  let at = 0;
  for (const descriptor of descriptors) {
    starts.push(at);
    at += descriptor.ms;
  }
  const plan = [];
  let current = 0;
  for (let k = 0; k < count; k += 1) {
    const t = k * FRAME_MS;
    while (current < descriptors.length - 1 && t >= starts[current + 1]) current += 1;
    plan.push(current);
  }
  return plan;
}

/** Render one finished frame and write it as a PNG. */
async function renderFinished({ clip, descriptor, sources, osd, config, file }) {
  const rng = rngFor(clip, descriptor.index);
  const base = await renderBase(descriptor, sources, rng);
  const label = config.osd.modeLabels[descriptor.modeKey] ?? descriptor.modeKey;
  const rgb = await finish({
    base,
    rng,
    osd,
    spec: {
      label,
      counter: osd.counterText(descriptor.index),
      rec: descriptor.rec,
      noSignal: descriptor.kind === "lost",
    },
  });
  await sharp(rgb, { raw: { width: OUT_WIDTH, height: OUT_HEIGHT, channels: 3 } })
    .png({ compressionLevel: 1 })
    .toFile(file);
}

export async function measureDurationMs(file, job) {
  let text = "";
  const result = await run(
    "ffprobe",
    ["-v", "error", "-select_streams", "v:0", "-show_entries", "format=duration", "-of", "json", file],
    { onLine: (line) => (text += line) },
  );
  if (result.error || result.code !== 0) throw new Error(`ffprobe failed for ${path.basename(file)}.`);
  job?.log(`ffprobe: ${text.replace(/\s+/g, " ")}`);
  const duration = Number(JSON.parse(text).format.duration);
  return Math.round(duration * 1000);
}

/**
 * Build one clip into `<tempRoot>/<clip>.mp4`.
 * Resolves { ok: true, file, durationMs } or { ok: false, reason }.
 */
export async function buildClip({ job, config, sources, osd, clip, tempRoot, onChild }) {
  const descriptors = expandClip(config, config.clips[clip].steps);
  const plan = outputPlan(descriptors);
  const folder = path.join(tempRoot, clip);
  fs.mkdirSync(folder, { recursive: true });
  job.log(`Clip ${clip}: ${descriptors.length} finished frames, ${plan.length} output frames.`);

  const finishedFile = (index) => path.join(folder, `f_${index}.png`);
  for (const descriptor of descriptors) {
    await renderFinished({ clip, descriptor, sources, osd, config, file: finishedFile(descriptor.index) });
  }
  plan.forEach((current, k) => {
    fs.copyFileSync(finishedFile(descriptors[current].index), path.join(folder, `o_${String(k + 1).padStart(5, "0")}.png`));
  });

  const output = path.join(tempRoot, `${clip}.mp4`);
  const args = [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    "-loglevel",
    "warning",
    "-y",
    "-framerate",
    "25",
    "-start_number",
    "1",
    "-i",
    path.join(folder, "o_%05d.png"),
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "22",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "25",
    "-threads",
    "1",
    "-fflags",
    "+bitexact",
    "-flags:v",
    "+bitexact",
    "-map_metadata",
    "-1",
    "-movflags",
    "+faststart",
    ...config.encoding.extraArgs,
    output,
  ];
  const result = await run("ffmpeg", args, { onLine: (line) => job.log(line), onChild });
  if (result.error || result.code !== 0) {
    return { ok: false, reason: `ffmpeg failed for clip ${clip} (exit code ${result.code ?? "none"}).` };
  }
  const durationMs = await measureDurationMs(output, job);
  // the frames of this clip are no longer needed
  fs.rmSync(folder, { recursive: true, force: true });
  return { ok: true, file: output, durationMs };
}
