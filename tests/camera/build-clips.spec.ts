// build_clips on synthetic frames: the written files, the manifest, the finish and the building blocks.
// Everything is read back from the files with ffprobe, ffmpeg and sharp.
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { makeProject, writeFrame, CLIP_NAMES, type TestProject } from "./helpers/project";
import { startServer, type RunningServer } from "./helpers/server";
import { decodeFrames, difference, durationMs, probe, region, sha8, topLevelBoxes, wholeFrame, type Box } from "./helpers/media";

const EXPECTED_MS: Record<string, number> = {
  in_0: 5920,
  in_1: 2420,
  in_2: 2520,
  in_4: 8100,
  in_5: 4510,
  night_2: 2000,
  night_3: 2000,
  night_4: 2000,
  night_6: 2000,
  color_6: 2000,
};

let project: TestProject;
let server: RunningServer;
const mp4 = (name: string) => path.join(project.clipFolder, `${name}.mp4`);
const manifest = () => JSON.parse(fs.readFileSync(project.manifestPath, "utf8"));

async function buildAll(clips?: string[]) {
  const started = await server.call("build_clips", clips ? { clips } : {});
  expect(started.isError, started.text).toBe(false);
  expect(started.json.state).toBe("running");
  const done = await server.waitForJob(started.json.jobId);
  expect(done.state, JSON.stringify(done.reason ?? done.logTail?.slice(-5))).toBe("succeeded");
  return done;
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  test.setTimeout(300_000);
  project = await makeProject();
  server = await startServer({ project });
  await buildAll();
});

test.afterAll(async () => {
  await server?.close();
  project?.cleanup();
});

test.describe("build_clips outputs", () => {
  test("writes ten clips, the reference GIF and the manifest with the right encoding and durations", { tag: "@core" }, async () => {
    for (const name of CLIP_NAMES) expect(fs.existsSync(mp4(name)), name).toBe(true);
    expect(fs.existsSync(path.join(project.clipFolder, "ref_day.gif"))).toBe(true);
    expect(fs.existsSync(project.manifestPath)).toBe(true);

    for (const name of CLIP_NAMES) {
      const info = await probe(mp4(name));
      expect(info.streams.filter((stream: any) => stream.codec_type === "audio"), `${name} audio`).toEqual([]);
      const video = info.streams.find((stream: any) => stream.codec_type === "video");
      expect(video.codec_name).toBe("h264");
      expect(video.pix_fmt).toBe("yuv420p");
      expect([video.width, video.height]).toEqual([640, 360]);
      expect(video.r_frame_rate).toBe("25/1");
      expect(video.avg_frame_rate).toBe("25/1");
      const boxes = topLevelBoxes(mp4(name));
      expect(boxes.indexOf("moov"), `${name} moov`).toBeGreaterThanOrEqual(0);
      expect(boxes.indexOf("moov")).toBeLessThan(boxes.indexOf("mdat"));
      expect(Math.abs((await durationMs(mp4(name))) - EXPECTED_MS[name]), `${name} duration`).toBeLessThanOrEqual(100);
    }
  });

  test("the manifest holds exactly the ten clips with their duration and a content hash", { tag: "@core" }, async () => {
    const entries = manifest();
    expect(Object.keys(entries)).toEqual([...CLIP_NAMES]);
    for (const name of CLIP_NAMES) {
      expect(entries[name].durationMs).toBe(await durationMs(mp4(name)));
      expect(Number.isInteger(entries[name].durationMs)).toBe(true);
      expect(entries[name].v).toMatch(/^[0-9a-f]{8}$/);
      expect(entries[name].v).toBe(sha8(mp4(name)));
    }
    expect(entries.ref_day).toBeUndefined();
  });

  test("the reference GIF has six pages of 160 ms, loops without end and is 640x360", { tag: "@core" }, async () => {
    const meta = await sharp(path.join(project.clipFolder, "ref_day.gif"), { animated: true }).metadata();
    expect(meta.format).toBe("gif");
    expect(meta.pages).toBe(6);
    expect(meta.delay).toEqual([160, 160, 160, 160, 160, 160]);
    expect(meta.loop).toBe(0);
    expect(meta.width).toBe(640);
    expect(meta.pageHeight ?? meta.height).toBe(360);
  });
});

// ---------------------------------------------------------------------------------------------
// The finish and the building blocks, read from decoded frames of the shared build.

const TITLE: Box = { x: 10, y: 10, w: 200, h: 14 };
const STAMP: Box = { x: 455, y: 10, w: 175, h: 14 };
const COUNTER: Box = { x: 535, y: 335, w: 95, h: 15 };
const LABEL: Box = { x: 10, y: 335, w: 24, h: 15 };
const REC_TEXT: Box = { x: 52, y: 335, w: 36, h: 15 };
const REC_DOT: Box = { x: 35, y: 337, w: 9, h: 12 };
const MIDDLE: Box = { x: 100, y: 60, w: 440, h: 240 };

/** Output frame index at a time in milliseconds (frame k shows time 40 ms * k). */
const at = (ms: number) => Math.floor(ms / 40);

function rowRatio(frame: Buffer): number {
  let on = 0;
  let onCount = 0;
  let off = 0;
  let offCount = 0;
  for (let y = MIDDLE.y; y < MIDDLE.y + MIDDLE.h; y += 1) {
    const row = region(frame, { x: MIDDLE.x, y, w: MIDDLE.w, h: 1 }).luma;
    if (y % 3 === 0) {
      on += row;
      onCount += 1;
    } else {
      off += row;
      offCount += 1;
    }
  }
  return on / onCount / (off / offCount);
}

test.describe("the finish on flat-color frames", () => {
  let frames: Buffer[];
  test.beforeAll(async () => {
    test.setTimeout(120_000);
    frames = await decodeFrames(mp4("night_3"));
  });

  test("every third row is darker by about 10%", { tag: "@core" }, async () => {
    for (const k of [2, 12, 22]) {
      const ratio = rowRatio(frames[k]);
      expect(ratio).toBeGreaterThan(0.82);
      expect(ratio).toBeLessThan(0.96);
    }
  });

  test("noise differs from one finished frame to the next and the brightness stays near the source", { tag: "@core" }, async () => {
    // output frames 0..4 show finished frame 1, 5..9 show finished frame 2
    const same = difference(frames[1], frames[3]);
    const next = difference(frames[2], frames[7]);
    expect(next).toBeGreaterThan(3);
    expect(next).toBeGreaterThan(same * 2);
    // base 120: grain pulls toward 127.5, scanlines take a third of 10%, brightness varies up to 5%
    const expected = (0.94 * 120 + 0.06 * 127.5) * (1 - 0.1 / 3);
    for (const k of [2, 7, 12, 17, 22]) {
      const mean = region(frames[k], MIDDLE).luma;
      expect(mean).toBeGreaterThan(expected * 0.93);
      expect(mean).toBeLessThan(expected * 1.07);
    }
  });

  test("light pixels appear at the four OSD texts and the red dot and REC blink on every other finished frame", { tag: "@core" }, async () => {
    const odd = frames[2];
    const even = frames[7];
    for (const box of [TITLE, STAMP, COUNTER, LABEL]) {
      expect(region(odd, box).lit, JSON.stringify(box)).toBeGreaterThan(15);
      expect(region(even, box).lit, JSON.stringify(box)).toBeGreaterThan(15);
    }
    expect(region(odd, REC_TEXT).lit).toBeGreaterThan(10);
    expect(region(odd, REC_DOT).r - region(odd, REC_DOT).g).toBeGreaterThan(50);
    expect(region(even, REC_TEXT).lit).toBe(0);
    expect(region(even, REC_DOT).r - region(even, REC_DOT).g).toBeLessThan(20);
    expect(region(frames[12], REC_TEXT).lit).toBeGreaterThan(10);
  });
});

test.describe("the building blocks", () => {
  test("lost frames are gray static and differ from hold frames; the glitch has no REC and a dark middle frame", { tag: "@core" }, async () => {
    test.setTimeout(120_000);
    const frames = await decodeFrames(mp4("in_0"), 60);
    // lost 0..600 ms: output frames 0..14
    for (const k of [1, 6, 11]) {
      const luma = region(frames[k], wholeFrame).luma;
      expect(luma, `lost ${k}`).toBeGreaterThan(35);
      expect(luma, `lost ${k}`).toBeLessThan(90);
      expect(region(frames[k], { x: 250, y: 165, w: 140, h: 30 }).lit, `NO SIGNAL ${k}`).toBeGreaterThan(30);
    }
    const hold = region(frames[at(1500)], wholeFrame).luma;
    expect(hold).toBeGreaterThan(60);
    expect(difference(frames[6], frames[at(1500)])).toBeGreaterThan(30);

    // glitch night_0->night_0 (6 frames of 70 ms) from 600 to 1020 ms: output frames 15..25
    const window = Array.from({ length: 11 }, (_, i) => 15 + i);
    for (const k of window) expect(region(frames[k], REC_TEXT).lit, `REC in glitch frame ${k}`).toBe(0);
    const lumas = window.map((k) => region(frames[k], wholeFrame).luma);
    const darkest = window[lumas.indexOf(Math.min(...lumas))];
    // the middle finished frame (index 3 of the glitch) shows from 810 to 880 ms: only output frame 21
    expect(darkest).toBe(21);
    const around = (region(frames[19], wholeFrame).luma + region(frames[23], wholeFrame).luma) / 2;
    const ratio = lumas[window.indexOf(21)] / around;
    expect(ratio).toBeGreaterThan(0.15);
    expect(ratio).toBeLessThan(0.45);
  });

  test("the flash is brighter than the source, then darker; the marker grows with each zoom step; the red stays red", { tag: "@core" }, async () => {
    test.setTimeout(120_000);
    const frames = await decodeFrames(mp4("in_5"));
    const source = region(frames[at(500)], MIDDLE).luma;
    // flash from 1000 ms: 90 ms at x2.6, 90 ms at x3.4, 90 ms at x0.2 of color_6
    expect(region(frames[26], MIDDLE).luma).toBeGreaterThan(source * 1.5);
    expect(region(frames[29], MIDDLE).luma).toBeGreaterThan(source * 1.5);
    const after = region(frames[31], MIDDLE).luma;
    expect(after).toBeLessThan(source * 0.6);
    expect(after).toBeLessThan(region(frames[at(1800)], MIDDLE).luma);

    // zoom steps: 120 ms each from 2470 ms; the marker at (633, 372) sits at the middle of the view
    const centerBox: Box = { x: 220, y: 100, w: 200, h: 160 };
    const before = region(frames[at(2400)], centerBox).lit;
    const counts = Array.from({ length: 7 }, (_, j) => region(frames[63 + 3 * j], centerBox).lit);
    expect(counts[0]).toBeGreaterThan(before);
    for (let j = 1; j < counts.length; j += 1) expect(counts[j], `step ${j}: ${counts}`).toBeGreaterThan(counts[j - 1]);

    // the red patch of color_6 in the last hold (zoom 3.0) keeps green and blue below 40% of red
    const patch = region(frames[at(4000)], { x: 390, y: 140, w: 30, h: 40 });
    expect(patch.r).toBeGreaterThan(120);
    expect(patch.g).toBeLessThan(patch.r * 0.4);
    expect(patch.b).toBeLessThan(patch.r * 0.4);
  });

  test("the color_6 hold clip is zoomed in and its red stays red", { tag: "@core" }, async () => {
    const frames = await decodeFrames(mp4("color_6"), 20);
    const patch = region(frames[10], { x: 390, y: 140, w: 30, h: 40 });
    expect(patch.r).toBeGreaterThan(120);
    expect(patch.g).toBeLessThan(patch.r * 0.4);
    expect(patch.b).toBeLessThan(patch.r * 0.4);
  });
});

// ---------------------------------------------------------------------------------------------
// Rebuilds: same frames, same hashes; a changed frame changes only the clips it feeds.

test.describe("rebuilds and the manifest", () => {
  test("a second build of unchanged frames writes the same hash for every clip", { tag: "@core" }, async () => {
    test.setTimeout(300_000);
    const before = manifest();
    await buildAll();
    expect(manifest()).toEqual(before);
  });

  test("a changed frame makes its clips stale and changes only their hashes; a rebuild clears the stale flags", { tag: "@core" }, async () => {
    test.setTimeout(300_000);
    const before = manifest();
    await writeFrame(project.frameFile("night_2"), "night_2", [60, 100, 140]);
    const stale = await server.call("list_media");
    const staleNames = stale.json.clips.filter((clip: any) => clip.stale).map((clip: any) => clip.name);
    expect(staleNames.sort()).toEqual(["in_0", "in_1", "night_2"]);

    await buildAll();
    const after = manifest();
    const changed = CLIP_NAMES.filter((name) => after[name].v !== before[name].v);
    expect(changed.sort()).toEqual(["in_0", "in_1", "night_2"]);
    const cleared = await server.call("list_media");
    expect(cleared.json.clips.filter((clip: any) => clip.stale)).toEqual([]);
    expect(cleared.json.warnings.filter((warning: string) => warning.includes("stale"))).toEqual([]);
  });

  test("building one clip writes only that clip and its manifest entry", { tag: "@core" }, async () => {
    test.setTimeout(300_000);
    const before = manifest();
    const bytes = Object.fromEntries(CLIP_NAMES.map((name) => [name, fs.readFileSync(mp4(name))]));
    const times = Object.fromEntries(CLIP_NAMES.map((name) => [name, fs.statSync(mp4(name)).mtimeMs]));
    await writeFrame(project.frameFile("night_3"), "night_3", [140, 90, 90]);

    const done = await buildAll(["night_3"]);
    expect(done.files).toEqual(["public/cam/night_3.mp4", "public/cam/manifest.json"]);
    const after = manifest();
    expect(after.night_3.v).not.toBe(before.night_3.v);
    for (const name of CLIP_NAMES.filter((clip) => clip !== "night_3")) {
      expect(after[name], name).toEqual(before[name]);
      expect(fs.statSync(mp4(name)).mtimeMs).toBe(times[name]);
      expect(Buffer.compare(fs.readFileSync(mp4(name)), bytes[name])).toBe(0);
    }
    expect(Object.keys(after)).toEqual([...CLIP_NAMES]);
  });

  test("a missing manifest is created by a partial build", { tag: "@core" }, async () => {
    test.setTimeout(300_000);
    fs.rmSync(project.manifestPath);
    await buildAll(["night_2"]);
    expect(Object.keys(manifest())).toEqual(["night_2"]);
  });
});
