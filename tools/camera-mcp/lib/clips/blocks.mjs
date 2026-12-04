// The five building blocks: expand a clip sequence into finished-frame descriptors and render their base images.
import { OUT_WIDTH, OUT_HEIGHT } from "./source.mjs";

const LOST_FRAME_MS = 120;
const GLITCH_FRAME_MS = 70;
const FLASH_FRAME_MS = 90;
const ZOOM_FRAME_MS = 120;
const GLITCH_BANDS = 4;
const BAND_MIN = 6;
const BAND_MAX = 28;
const BAND_SHIFT = 40;
const CHANNEL_SPLIT = 6;
const GLITCH_MIDDLE_SCALE = 0.25;
const FLASH_SCALES = [2.6, 3.4];
const FLASH_LAST_SCALE = 0.2;
const LOST_NOISE_MAX = 115;

/**
 * Expand a clip's steps into descriptors numbered from 1 (the Frame_Counter).
 * { index, kind, ms, frame, zoom?, brightnessScale, modeKey, rec }
 */
export function expandClip(config, steps) {
  const modeOf = (frame) => config.frames.find((entry) => entry.name === frame).mode;
  const list = [];
  const push = (descriptor) => list.push({ brightnessScale: 1, zoom: undefined, ...descriptor });

  for (const step of steps) {
    if (step.block === "hold") {
      const count = Math.ceil(step.ms / step.stepMs);
      for (let i = 0; i < count; i += 1) {
        const ms = i < count - 1 ? step.stepMs : step.ms - step.stepMs * (count - 1);
        push({ kind: "hold", ms, frame: step.frame, zoom: step.zoom, modeKey: modeOf(step.frame) });
      }
    } else if (step.block === "lost") {
      for (let i = 0; i < Math.round(step.ms / LOST_FRAME_MS); i += 1) {
        push({ kind: "lost", ms: LOST_FRAME_MS, frame: null, modeKey: null });
      }
    } else if (step.block === "glitch") {
      const middle = Math.floor(step.n / 2);
      for (let i = 0; i < step.n; i += 1) {
        const frame = i < step.n / 2 ? step.from : step.to;
        push({
          kind: "glitch",
          ms: GLITCH_FRAME_MS,
          frame,
          brightnessScale: i === middle ? GLITCH_MIDDLE_SCALE : 1,
          modeKey: modeOf(frame),
        });
      }
    } else if (step.block === "flash") {
      push({ kind: "flash", ms: FLASH_FRAME_MS, frame: step.from, brightnessScale: FLASH_SCALES[0], modeKey: modeOf(step.from) });
      push({ kind: "flash", ms: FLASH_FRAME_MS, frame: step.from, brightnessScale: FLASH_SCALES[1], modeKey: modeOf(step.from) });
      push({ kind: "flash", ms: FLASH_FRAME_MS, frame: step.to, brightnessScale: FLASH_LAST_SCALE, modeKey: modeOf(step.to) });
    } else if (step.block === "zoom") {
      push({ kind: "zoom", ms: ZOOM_FRAME_MS, frame: step.frame, zoom: step.factor, modeKey: modeOf(step.frame) });
    }
  }

  list.forEach((descriptor, i) => {
    descriptor.index = i + 1;
    descriptor.rec = descriptor.index % 2 === 1 && descriptor.kind !== "glitch" && descriptor.kind !== "lost";
  });
  // a lost frame keeps the mode label of the first frame that follows it, else the one before it
  list.forEach((descriptor, i) => {
    if (descriptor.kind !== "lost") return;
    const next = list.slice(i + 1).find((other) => other.modeKey);
    const previous = [...list.slice(0, i)].reverse().find((other) => other.modeKey);
    descriptor.modeKey = (next ?? previous)?.modeKey ?? "IR";
  });
  return list;
}

/** The frames a clip's descriptors read. */
export const framesOfDescriptors = (descriptors) => [...new Set(descriptors.filter((d) => d.frame).map((d) => d.frame))];

/** Total display time of a clip in milliseconds. */
export const totalMs = (descriptors) => descriptors.reduce((sum, d) => sum + d.ms, 0);

function scale(base, factor) {
  const out = new Uint8ClampedArray(base.length);
  for (let i = 0; i < base.length; i += 1) out[i] = base[i] * factor;
  return out;
}

/** Four bands shifted sideways with wrap-around, then the red and blue channel split. */
function glitch(base, rng) {
  const out = new Uint8ClampedArray(base);
  const rowBytes = OUT_WIDTH * 3;
  for (let band = 0; band < GLITCH_BANDS; band += 1) {
    const height = BAND_MIN + Math.floor(rng() * (BAND_MAX - BAND_MIN + 1));
    const top = Math.floor(rng() * (OUT_HEIGHT - height + 1));
    const shift = Math.round((rng() * 2 - 1) * BAND_SHIFT);
    for (let y = top; y < top + height; y += 1) {
      const row = y * rowBytes;
      for (let x = 0; x < OUT_WIDTH; x += 1) {
        const from = (((x - shift) % OUT_WIDTH) + OUT_WIDTH) % OUT_WIDTH;
        out[row + x * 3] = base[row + from * 3];
        out[row + x * 3 + 1] = base[row + from * 3 + 1];
        out[row + x * 3 + 2] = base[row + from * 3 + 2];
      }
    }
  }
  const split = new Uint8ClampedArray(out);
  for (let y = 0; y < OUT_HEIGHT; y += 1) {
    const row = y * rowBytes;
    for (let x = 0; x < OUT_WIDTH; x += 1) {
      split[row + x * 3] = out[row + Math.max(0, x - CHANNEL_SPLIT) * 3];
      split[row + x * 3 + 2] = out[row + Math.min(OUT_WIDTH - 1, x + CHANNEL_SPLIT) * 3 + 2];
    }
  }
  return split;
}

/**
 * The base image of a descriptor before the finish: a 640x360 RGB array.
 * `rng` is the generator of this finished frame; the glitch bands and the lost noise draw from it first.
 */
export async function renderBase(descriptor, sources, rng) {
  if (descriptor.kind === "lost") {
    const out = new Uint8ClampedArray(OUT_WIDTH * OUT_HEIGHT * 3);
    for (let p = 0; p < OUT_WIDTH * OUT_HEIGHT; p += 1) {
      const value = rng() * LOST_NOISE_MAX;
      out[p * 3] = value;
      out[p * 3 + 1] = value;
      out[p * 3 + 2] = value;
    }
    return out;
  }
  const view = descriptor.zoom ? await sources.zoomView(descriptor.frame, descriptor.zoom) : await sources.view(descriptor.frame);
  if (descriptor.kind === "glitch") {
    const shifted = glitch(view, rng);
    return descriptor.brightnessScale === 1 ? shifted : scale(shifted, descriptor.brightnessScale);
  }
  if (descriptor.brightnessScale !== 1) return scale(view, descriptor.brightnessScale);
  return view;
}
