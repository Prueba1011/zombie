// Source frames: decode, red push, the 640x360 view and the zoom views.
import path from "node:path";
import sharp from "../sharp.mjs";
import { PlainError } from "../config.mjs";

export const OUT_WIDTH = 640;
export const OUT_HEIGHT = 360;
const SRC_WIDTH = 1280;
const SRC_HEIGHT = 720;

/** Red push on a raw RGB buffer (in place): strongly red pixels get redder, the rest stay. */
export function redPush(raw, { minRed, ratio, redGain, otherGain }) {
  for (let i = 0; i < raw.length; i += 3) {
    const r = raw[i];
    const g = raw[i + 1];
    const b = raw[i + 2];
    if (r > minRed && r > ratio * g && r > ratio * b) {
      raw[i] = Math.min(255, Math.round(r * redGain));
      raw[i + 1] = Math.round(g * otherGain);
      raw[i + 2] = Math.round(b * otherGain);
    }
  }
}

export class Sources {
  constructor(config) {
    this.config = config;
    this.raw = new Map();
    this.views = new Map();
  }

  /** The path of a frame file, relative form for messages. */
  file(name) {
    return path.join(this.config.abs.frameFolder, `${name}.png`);
  }

  /** Check that every named frame exists as 1280x720; returns the list of plain problems. */
  static async problems(config, names) {
    const out = [];
    for (const name of names) {
      const file = path.join(config.abs.frameFolder, `${name}.png`);
      try {
        const { width, height } = await sharp(file).metadata();
        if (width !== SRC_WIDTH || height !== SRC_HEIGHT) {
          out.push({ name, text: `${file} is ${width}x${height}, not 1280x720, so it counts as missing.`, wrongSize: true });
        }
      } catch {
        out.push({ name, text: `Frame ${name} is missing (${file}).` });
      }
    }
    return out;
  }

  async load(name) {
    if (this.raw.has(name)) return;
    const file = this.file(name);
    let meta;
    try {
      meta = await sharp(file).metadata();
    } catch {
      throw new PlainError(`Frame ${name} is missing (${file}).`);
    }
    if (meta.width !== SRC_WIDTH || meta.height !== SRC_HEIGHT) {
      throw new PlainError(`${file} is ${meta.width}x${meta.height}, not 1280x720, so it counts as missing.`);
    }
    const { data, info } = await sharp(file).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
    if (info.channels !== 3) throw new PlainError(`${file} could not be read as an RGB image.`);
    const raw = Buffer.from(data);
    const frame = this.config.frames.find((entry) => entry.name === name);
    if (frame?.redPush) redPush(raw, this.config.redPush);
    this.raw.set(name, raw);
  }

  async loadAll(names) {
    for (const name of names) await this.load(name);
  }

  async #resize(raw, region) {
    let image = sharp(raw, { raw: { width: SRC_WIDTH, height: SRC_HEIGHT, channels: 3 } });
    if (region) image = image.extract(region);
    return image.resize(OUT_WIDTH, OUT_HEIGHT, { kernel: "lanczos3", fit: "fill" }).raw().toBuffer();
  }

  /** The 640x360 view of a frame. Call load() first. */
  async view(name) {
    const key = `${name}`;
    if (!this.views.has(key)) this.views.set(key, await this.#resize(this.raw.get(name)));
    return this.views.get(key);
  }

  /** The zoom view: a region of 1280/f x 720/f centered on the zoom target, clamped, scaled to 640x360. */
  async zoomView(name, factor) {
    const key = `${name}@${factor}`;
    if (!this.views.has(key)) {
      const width = Math.round(SRC_WIDTH / factor);
      const height = Math.round(SRC_HEIGHT / factor);
      const { x, y } = this.config.zoomTarget;
      const left = Math.min(Math.max(Math.round(x - width / 2), 0), SRC_WIDTH - width);
      const top = Math.min(Math.max(Math.round(y - height / 2), 0), SRC_HEIGHT - height);
      this.views.set(key, await this.#resize(this.raw.get(name), { left, top, width, height }));
    }
    return this.views.get(key);
  }
}
