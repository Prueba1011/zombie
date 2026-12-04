// Accept the images Codex left in the scratch folder, make them 1280x720 and put them in the frame folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "./sharp.mjs";
import { publish } from "./publish.mjs";
import { relativeToRoot } from "./config.mjs";

export const FRAME_WIDTH = 1280;
export const FRAME_HEIGHT = 720;

/** The largest centered 16:9 region of an image. */
export function centerCrop(width, height) {
  let cropWidth = width;
  let cropHeight = height;
  if (width * 9 > height * 16) cropWidth = Math.round((height * 16) / 9);
  else cropHeight = Math.round((width * 9) / 16);
  return {
    left: Math.floor((width - cropWidth) / 2),
    top: Math.floor((height - cropHeight) / 2),
    width: cropWidth,
    height: cropHeight,
  };
}

/** A result is accepted only when it exists, is a readable image and is newer than the job start. */
async function accept(file, jobStart) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.mtimeMs <= jobStart) return null;
  try {
    const { width, height } = await sharp(file).metadata();
    return width && height ? { width, height } : null;
  } catch {
    return null;
  }
}

/**
 * Process the results of the frames the job set out to generate.
 * Returns { written: [relative paths], missing: [names] }.
 */
export async function collectFrames({ job, config, names, jobStart }) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "camera-frames-"));
  const written = [];
  const missing = [];
  try {
    for (const name of names) {
      const source = path.join(config.abs.scratchFolder, `${name}.png`);
      const size = await accept(source, jobStart);
      if (!size) {
        missing.push(name);
        job.log(`No accepted result for ${name}.`);
        continue;
      }
      const temp = path.join(work, `${name}.png`);
      if (size.width === FRAME_WIDTH && size.height === FRAME_HEIGHT) {
        await sharp(source).png().toFile(temp);
      } else {
        await sharp(source)
          .extract(centerCrop(size.width, size.height))
          .resize(FRAME_WIDTH, FRAME_HEIGHT, { kernel: "lanczos3", fit: "fill" })
          .png()
          .toFile(temp);
      }
      const target = path.join(config.abs.frameFolder, `${name}.png`);
      publish(temp, target, job.id);
      written.push(relativeToRoot(config, target));
      job.log(`Wrote ${relativeToRoot(config, target)} (from ${size.width}x${size.height}).`);
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  return { written, missing };
}
