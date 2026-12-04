// On-screen text: JetBrains Mono layers (regular and bold, from the bundled files only), drawn last.
import fs from "node:fs";
import sharp from "../sharp.mjs";
import { PlainError } from "../config.mjs";
import { OUT_WIDTH, OUT_HEIGHT } from "./source.mjs";

const MARGIN = 10;
const TEXT_COLOR = [0xee, 0xee, 0xee];
const REC_COLOR = [0xff, 0x2d, 0x2d];
const DOT_RADIUS = 4;

/** An alpha mask trimmed to its ink box. */
function trim(data, width, height, channels, alphaOffset) {
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * channels + alphaOffset] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { w: 1, h: 1, alpha: new Uint8Array(1) };
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const alpha = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) alpha[y * w + x] = data[((y + minY) * width + (x + minX)) * channels + alphaOffset];
  }
  return { w, h, alpha };
}

/** Color the mask and add a black shadow offset by (1, 1). The layer is one pixel larger each way. */
function makeLayer({ w, h, alpha }, color) {
  const lw = w + 1;
  const lh = h + 1;
  const rgba = new Uint8ClampedArray(lw * lh * 4);
  for (let y = 0; y < lh; y += 1) {
    for (let x = 0; x < lw; x += 1) {
      const t = x < w && y < h ? alpha[y * w + x] / 255 : 0;
      const s = x >= 1 && y >= 1 ? alpha[(y - 1) * w + (x - 1)] / 255 : 0;
      const out = t + s * (1 - t);
      const i = (y * lw + x) * 4;
      if (out > 0) {
        const k = t / out;
        rgba[i] = color[0] * k;
        rgba[i + 1] = color[1] * k;
        rgba[i + 2] = color[2] * k;
        rgba[i + 3] = out * 255;
      }
    }
  }
  return { w: lw, h: lh, ink: { w, h }, rgba };
}

/** Alpha-composite a layer onto an RGB frame, in place. */
function blend(frame, layer, left, top) {
  for (let y = 0; y < layer.h; y += 1) {
    const fy = top + y;
    if (fy < 0 || fy >= OUT_HEIGHT) continue;
    for (let x = 0; x < layer.w; x += 1) {
      const fx = left + x;
      if (fx < 0 || fx >= OUT_WIDTH) continue;
      const li = (y * layer.w + x) * 4;
      const a = layer.rgba[li + 3] / 255;
      if (a === 0) continue;
      const fi = (fy * OUT_WIDTH + fx) * 3;
      frame[fi] = layer.rgba[li] * a + frame[fi] * (1 - a);
      frame[fi + 1] = layer.rgba[li + 1] * a + frame[fi + 1] * (1 - a);
      frame[fi + 2] = layer.rgba[li + 2] * a + frame[fi + 2] * (1 - a);
    }
  }
}

export class Osd {
  constructor(config) {
    this.config = config;
    this.cache = new Map();
  }

  /** Fail with a plain error when a font file is missing, and check that the bold file really draws bold. */
  async check() {
    for (const file of [this.config.abs.fontRegular, this.config.abs.fontBold]) {
      if (!fs.existsSync(file)) throw new PlainError(`Font file missing: ${file}.`);
    }
    const regular = await this.#mask("IR", false, 15);
    const bold = await this.#mask("IR", true, 15);
    const sum = (mask) => mask.alpha.reduce((total, value) => total + value, 0);
    if (sum(regular) === sum(bold)) {
      throw new PlainError(`The bold font ${this.config.abs.fontBold} did not draw differently from the regular font.`);
    }
  }

  async #mask(text, bold, size) {
    const key = `mask|${bold ? "b" : "r"}|${size}|${text}`;
    if (!this.cache.has(key)) {
      this.cache.set(
        key,
        (async () => {
          const fontfile = bold ? this.config.abs.fontBold : this.config.abs.fontRegular;
          const font = bold ? `JetBrains Mono Bold ${size}` : `JetBrains Mono ${size}`;
          const { data, info } = await sharp({ text: { text, font, fontfile, dpi: 72, rgba: true } })
            .raw()
            .toBuffer({ resolveWithObject: true });
          return trim(data, info.width, info.height, info.channels, info.channels - 1);
        })(),
      );
    }
    return this.cache.get(key);
  }

  async #layer(text, bold, size = 15, color = TEXT_COLOR) {
    const key = `layer|${bold ? "b" : "r"}|${size}|${text}`;
    if (!this.cache.has(key)) this.cache.set(key, makeLayer(await this.#mask(text, bold, size), color));
    const hit = this.cache.get(key);
    return hit;
  }

  #dot() {
    if (!this.cache.has("dot")) {
      const size = DOT_RADIUS * 2;
      const alpha = new Uint8Array(size * size);
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const distance = Math.hypot(x + 0.5 - DOT_RADIUS, y + 0.5 - DOT_RADIUS);
          alpha[y * size + x] = Math.round(Math.min(1, Math.max(0, DOT_RADIUS + 0.5 - distance)) * 255);
        }
      }
      this.cache.set("dot", makeLayer({ w: size, h: size, alpha }, REC_COLOR));
    }
    return this.cache.get("dot");
  }

  /**
   * Draw the OSD onto a 640x360 RGB frame (in place).
   * spec: { stamp, label (mode label, drawn bold), counter (text), rec (boolean), noSignal (boolean) }
   */
  async draw(frame, spec) {
    const { osd } = this.config;
    // title, top left
    const title = await this.#layer(osd.title, false);
    blend(frame, title, MARGIN, MARGIN);
    // stamp, top right
    const stamp = await this.#layer(spec.stamp ?? osd.frozenStamp, false);
    blend(frame, stamp, OUT_WIDTH - MARGIN - stamp.ink.w, MARGIN);
    // counter, bottom right
    const counter = await this.#layer(spec.counter, false);
    blend(frame, counter, OUT_WIDTH - MARGIN - counter.ink.w, OUT_HEIGHT - MARGIN - counter.ink.h);
    // mode label (bold), bottom left, then the red dot and REC when the frame blinks on
    const label = await this.#layer(spec.label, true);
    const labelTop = OUT_HEIGHT - MARGIN - label.ink.h;
    blend(frame, label, MARGIN, labelTop);
    if (spec.rec) {
      const dot = this.#dot();
      const dotLeft = MARGIN + label.ink.w + 8;
      blend(frame, dot, dotLeft, labelTop + Math.round((label.ink.h - DOT_RADIUS * 2) / 2));
      const rec = await this.#layer("REC", false);
      blend(frame, rec, dotLeft + DOT_RADIUS * 2 + 6, OUT_HEIGHT - MARGIN - rec.ink.h);
    }
    if (spec.noSignal) {
      const big = await this.#layer("NO SIGNAL", true, 15);
      blend(frame, big, Math.round((OUT_WIDTH - big.ink.w) / 2), Math.round((OUT_HEIGHT - big.ink.h) / 2));
    }
  }

  /** The counter text, for example "FRAME 0007". */
  counterText(n) {
    const { counterPrefix, counterDigits } = this.config.osd;
    return `${counterPrefix}${String(n).padStart(counterDigits, "0")}`;
  }
}
