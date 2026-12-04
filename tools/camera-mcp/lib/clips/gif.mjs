// The reference GIF: six finished frames of ref_day, 160 ms each, looping without end.
import path from "node:path";
import sharp from "../sharp.mjs";
import { rngFor } from "./prng.mjs";
import { finish, GRAIN } from "./finish.mjs";
import { OUT_WIDTH, OUT_HEIGHT } from "./source.mjs";

/** "2026-11-27 14:02:11" plus whole seconds, without time zones: the clock is just text. */
export function stampPlus(base, seconds) {
  const match = base.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!match) return base;
  const total = Number(match[2]) * 3600 + Number(match[3]) * 60 + Number(match[4]) + seconds;
  const pad = (n) => String(n).padStart(2, "0");
  return `${match[1]} ${pad(Math.floor(total / 3600) % 24)}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
}

/** Build the GIF into `output`. Returns nothing; throws on failure. */
export async function buildGif({ job, config, sources, osd, output }) {
  const gif = config.referenceGif;
  const view = await sources.view(gif.frame);
  const label = config.osd.modeLabels[gif.label] ?? gif.label;
  const frames = [];
  for (let i = 1; i <= gif.frames; i += 1) {
    const rng = rngFor(`${gif.name}.gif`, i);
    frames.push(
      await finish({
        base: view,
        rng,
        osd,
        grain: GRAIN * gif.grainScale,
        spec: {
          label,
          counter: osd.counterText(i),
          rec: false,
          stamp: stampPlus(gif.stampBase, Math.floor((i - 1) / gif.stampSecondEveryFrames)),
        },
      }),
    );
  }
  job.log(`Reference GIF: ${gif.frames} frames of ${gif.delayMs} ms.`);
  const stacked = Buffer.concat(frames);
  await sharp(stacked, { raw: { width: OUT_WIDTH, height: OUT_HEIGHT * gif.frames, channels: 3, pageHeight: OUT_HEIGHT } })
    .gif({ delay: Array(gif.frames).fill(gif.delayMs), loop: 0 })
    .toFile(output);
  return path.basename(output);
}
