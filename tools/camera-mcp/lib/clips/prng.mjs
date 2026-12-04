// Seeded random numbers: every random value of a finished frame depends only on the clip name
// and the number of the frame in the clip, so two builds of the same frames write the same pixels.

/** FNV-1a, 32 bit. */
export function fnv1a32(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** mulberry32: a small fast generator that returns numbers in [0, 1). */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The generator of finished frame `index` (1-based) of `clip`. */
export const rngFor = (clip, index) => mulberry32(fnv1a32(`${clip}#${index}`));
