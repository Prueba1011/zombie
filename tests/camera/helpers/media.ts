// Observe the written media: ffprobe, ffmpeg decoding and region statistics.
import { spawn, execFile } from "node:child_process";
import fs from "node:fs";
import crypto from "node:crypto";

export const WIDTH = 640;
export const HEIGHT = 360;
const FRAME_BYTES = WIDTH * HEIGHT * 3;

export function probe(file: string): Promise<any> {
  return new Promise((resolve, reject) => {
    execFile(
      "ffprobe",
      ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
      { maxBuffer: 16 * 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(JSON.parse(stdout))),
    );
  });
}

/** Duration in whole milliseconds, the way the manifest holds it. */
export async function durationMs(file: string): Promise<number> {
  const info = await probe(file);
  return Math.round(Number(info.format.duration) * 1000);
}

/** Decode a clip into raw RGB frames of 640x360 (optionally only the first `count`). */
export function decodeFrames(file: string, count?: number): Promise<Buffer[]> {
  return new Promise((resolve, reject) => {
    const args = ["-v", "error", "-i", file, ...(count ? ["-frames:v", String(count)] : []), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"];
    const child = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    const frames: Buffer[] = [];
    let pending: Buffer = Buffer.alloc(0);
    child.stdout.on("data", (chunk: Buffer) => {
      pending = pending.length === 0 ? chunk : Buffer.concat([pending, chunk]);
      while (pending.length >= FRAME_BYTES) {
        frames.push(Buffer.from(pending.subarray(0, FRAME_BYTES)));
        pending = pending.subarray(FRAME_BYTES);
      }
    });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(frames) : reject(new Error(`ffmpeg exited with ${code}`))));
  });
}

export type Box = { x: number; y: number; w: number; h: number };
export type RegionStats = { r: number; g: number; b: number; luma: number; lit: number };

/** Mean color of a box, the mean luma, and the count of light pixels (luma above 170). */
export function region(frame: Buffer, box: Box): RegionStats {
  let r = 0;
  let g = 0;
  let b = 0;
  let lit = 0;
  const count = box.w * box.h;
  for (let y = box.y; y < box.y + box.h; y += 1) {
    for (let x = box.x; x < box.x + box.w; x += 1) {
      const i = (y * WIDTH + x) * 3;
      r += frame[i];
      g += frame[i + 1];
      b += frame[i + 2];
      if (0.299 * frame[i] + 0.587 * frame[i + 1] + 0.114 * frame[i + 2] > 170) lit += 1;
    }
  }
  return { r: r / count, g: g / count, b: b / count, luma: (0.299 * r + 0.587 * g + 0.114 * b) / count, lit };
}

export const wholeFrame: Box = { x: 0, y: 0, w: WIDTH, h: HEIGHT };

/** Mean absolute difference between two frames over their whole area. */
export function difference(a: Buffer, b: Buffer): number {
  let total = 0;
  for (let i = 0; i < FRAME_BYTES; i += 1) total += Math.abs(a[i] - b[i]);
  return total / FRAME_BYTES;
}

export function sha8(file: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
}

/** Top-level boxes of an MP4 file, in file order. */
export function topLevelBoxes(file: string): string[] {
  const fd = fs.openSync(file, "r");
  try {
    const size = fs.fstatSync(fd).size;
    const names: string[] = [];
    let offset = 0;
    const header = Buffer.alloc(16);
    while (offset + 8 <= size) {
      fs.readSync(fd, header, 0, 16, offset);
      let boxSize = header.readUInt32BE(0);
      const type = header.toString("latin1", 4, 8);
      if (boxSize === 1) boxSize = Number(header.readBigUInt64BE(8));
      if (boxSize === 0) boxSize = size - offset;
      names.push(type);
      if (boxSize < 8) break;
      offset += boxSize;
    }
    return names;
  } finally {
    fs.closeSync(fd);
  }
}
