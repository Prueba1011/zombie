// The finish of every frame, in a fixed order: grain, brightness variation, scanlines, OSD.
// The random values come from the frame's own generator, in a fixed order after the block's own values.
import { OUT_WIDTH, OUT_HEIGHT } from "./source.mjs";

export const GRAIN = 0.06;
export const GIF_GRAIN = 0.03;
export const BRIGHTNESS_VARIATION = 0.05;
export const SCANLINE_FACTOR = 0.9;

/**
 * @param base a 640x360 RGB buffer (not changed)
 * @param rng the generator of this finished frame
 * @param osd an Osd instance
 * @param spec what the OSD draws (see Osd.draw)
 * @param grain the noise share (0.06, or 0.03 for the GIF)
 * @returns a Buffer of 640x360 RGB
 */
export async function finish({ base, rng, osd, spec, grain = GRAIN }) {
  const out = new Uint8ClampedArray(OUT_WIDTH * OUT_HEIGHT * 3);
  // grain: a fresh gray noise value for every pixel
  const keep = 1 - grain;
  for (let p = 0; p < OUT_WIDTH * OUT_HEIGHT; p += 1) {
    const noise = rng() * 255 * grain;
    const i = p * 3;
    out[i] = base[i] * keep + noise;
    out[i + 1] = base[i + 1] * keep + noise;
    out[i + 2] = base[i + 2] * keep + noise;
  }
  // brightness: one factor per frame within +-5%
  const factor = 1 + (rng() * 2 - 1) * BRIGHTNESS_VARIATION;
  for (let i = 0; i < out.length; i += 1) out[i] = out[i] * factor;
  // scanlines: every third row, starting with the first, darkened by about 10%
  for (let y = 0; y < OUT_HEIGHT; y += 3) {
    const row = y * OUT_WIDTH * 3;
    for (let i = row; i < row + OUT_WIDTH * 3; i += 1) out[i] = out[i] * SCANLINE_FACTOR;
  }
  // OSD last, so the text is neither dimmed by the grain nor darkened by the scanlines
  await osd.draw(out, spec);
  return Buffer.from(out.buffer);
}
