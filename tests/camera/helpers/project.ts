// A temporary Project_Root with a copy of the config, the prompt file, the fonts and synthetic frames.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";

export const REAL_ROOT = path.resolve(__dirname, "..", "..", "..");
export const SERVER_PATH = path.join(REAL_ROOT, "tools", "camera-mcp", "server.mjs");

export const FRAME_NAMES = [
  "ref_day",
  "night_0",
  "night_1",
  "night_2",
  "night_3",
  "night_4",
  "night_5",
  "night_6",
  "walk_1",
  "walk_3",
  "color_6",
] as const;
export const CLIP_NAMES = ["in_0", "in_1", "in_2", "in_4", "in_5", "night_2", "night_3", "night_4", "night_6", "color_6"] as const;

/** Flat base color of each synthetic frame (kept apart so changing one frame is easy to see). */
export const FRAME_COLOR: Record<string, [number, number, number]> = {
  ref_day: [150, 150, 150],
  night_0: [90, 90, 90],
  night_1: [100, 100, 100],
  night_2: [110, 110, 110],
  night_3: [120, 120, 120],
  night_4: [130, 130, 130],
  night_5: [140, 140, 140],
  night_6: [95, 95, 95],
  walk_1: [105, 105, 105],
  walk_3: [115, 115, 115],
  color_6: [60, 60, 60],
};

/** Write one synthetic 1280x720 frame. color_6 also gets a red patch at (690, 360) and a white 16 px marker at (633, 372). */
export async function writeFrame(file: string, name: string, color?: [number, number, number]) {
  const [r, g, b] = color ?? FRAME_COLOR[name];
  const layers: OverlayOptions[] = [];
  if (name === "color_6") {
    layers.push({
      input: { create: { width: 40, height: 40, channels: 3, background: { r: 200, g: 20, b: 20 } } },
      left: 670,
      top: 340,
    });
    layers.push({
      input: { create: { width: 16, height: 16, channels: 3, background: { r: 255, g: 255, b: 255 } } },
      left: 625,
      top: 364,
    });
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp({ create: { width: 1280, height: 720, channels: 3, background: { r, g, b } } })
    .composite(layers)
    .png()
    .toFile(file);
}

export type TestProject = {
  root: string;
  configPath: string;
  frameFolder: string;
  clipFolder: string;
  scratchFolder: string;
  manifestPath: string;
  readConfig: () => any;
  editConfig: (change: (config: any) => void) => void;
  frameFile: (name: string) => string;
  cleanup: () => void;
};

export async function makeProject(options: { frames?: boolean } = {}): Promise<TestProject> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "camera test "));
  const copy = (relative: string) => {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(REAL_ROOT, relative), target);
  };
  copy("camera-media.config.json");
  copy(path.join("assets", "prompts", "camera-frames.md"));
  for (const font of fs.readdirSync(path.join(REAL_ROOT, "assets", "fonts"))) copy(path.join("assets", "fonts", font));
  const frameFolder = path.join(root, "assets", "cam-src");
  fs.mkdirSync(frameFolder, { recursive: true });
  if (options.frames !== false) {
    for (const name of FRAME_NAMES) await writeFrame(path.join(frameFolder, `${name}.png`), name);
  }
  const configPath = path.join(root, "camera-media.config.json");
  const project: TestProject = {
    root,
    configPath,
    frameFolder,
    clipFolder: path.join(root, "public", "cam"),
    scratchFolder: path.join(root, "tools", "camera-mcp", ".work"),
    manifestPath: path.join(root, "public", "cam", "manifest.json"),
    readConfig: () => JSON.parse(fs.readFileSync(configPath, "utf8")),
    editConfig: (change) => {
      const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
      change(config);
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    },
    frameFile: (name) => path.join(frameFolder, `${name}.png`),
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
  return project;
}
