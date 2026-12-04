// Media_Config: find, read and validate camera-media.config.json.
// Every problem becomes a PlainError with one sentence that names the file and the value.
import fs from "node:fs";
import path from "node:path";

export const CONFIG_FILE_NAME = "camera-media.config.json";
export const BLOCKS = ["hold", "glitch", "lost", "flash", "zoom"];

/** An error whose message is meant to be shown as is to the client. */
export class PlainError extends Error {
  constructor(message) {
    super(message);
    this.name = "PlainError";
  }
}

/** Parse `--config <path>` out of an argument list. Returns the value and the other arguments. */
export function takeConfigArg(argv) {
  const rest = [];
  let configArg = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--config") {
      configArg = argv[i + 1] ?? "";
      i += 1;
    } else if (argv[i].startsWith("--config=")) {
      configArg = argv[i].slice("--config=".length);
    } else {
      rest.push(argv[i]);
    }
  }
  return { configArg, rest };
}

/**
 * Where the Media_Config lives: --config, else the working directory,
 * else two levels above the entry file (tools/camera-mcp/ -> project root).
 */
export function resolveConfigPath({ configArg, cwd, entryDir }) {
  if (configArg) return path.resolve(cwd, configArg);
  const inCwd = path.join(cwd, CONFIG_FILE_NAME);
  if (fs.existsSync(inCwd)) return inCwd;
  return path.join(path.resolve(entryDir, "..", ".."), CONFIG_FILE_NAME);
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isString = (value) => typeof value === "string" && value.length > 0;
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

function get(object, dotted) {
  return dotted.split(".").reduce((value, key) => (value === undefined || value === null ? undefined : value[key]), object);
}

const REQUIRED = [
  ["paths.frameFolder", isString],
  ["paths.clipFolder", isString],
  ["paths.scratchFolder", isString],
  ["paths.promptFile", isString],
  ["paths.fontFolder", isString],
  ["paths.manifest", isString],
  ["fonts.regular", isString],
  ["fonts.bold", isString],
  ["codex.args", Array.isArray],
  ["codex.timeoutMinutes", isNumber],
  ["encoding.extraArgs", Array.isArray],
  ["osd.title", isString],
  ["osd.frozenStamp", isString],
  ["osd.modeLabels", isObject],
  ["osd.counterPrefix", (v) => typeof v === "string"],
  ["osd.counterDigits", isNumber],
  ["zoomTarget.x", isNumber],
  ["zoomTarget.y", isNumber],
  ["redPush.minRed", isNumber],
  ["redPush.ratio", isNumber],
  ["redPush.redGain", isNumber],
  ["redPush.otherGain", isNumber],
  ["batches", isObject],
  ["frames", (v) => Array.isArray(v) && v.length > 0],
  ["frameToClip", isObject],
  ["clips", isObject],
  ["referenceGif", isObject],
  ["referenceGif.name", isString],
  ["referenceGif.frame", isString],
  ["referenceGif.file", isString],
  ["referenceGif.frames", isNumber],
  ["referenceGif.delayMs", isNumber],
  ["referenceGif.label", isString],
  ["referenceGif.grainScale", isNumber],
  ["referenceGif.stampBase", isString],
  ["referenceGif.stampSecondEveryFrames", isNumber],
];

/** The frames a clip sequence uses, in first-use order. */
export function framesOfSteps(steps) {
  const used = [];
  const add = (name) => {
    if (name && !used.includes(name)) used.push(name);
  };
  for (const step of steps) {
    if (step.block === "hold" || step.block === "zoom") add(step.frame);
    if (step.block === "glitch" || step.block === "flash") {
      add(step.from);
      add(step.to);
    }
  }
  return used;
}

/** Check a parsed config. Returns the first plain problem as a string, or null. */
function problemOf(config, file) {
  const prefix = `Media_Config ${file}`;
  for (const [dotted, test] of REQUIRED) {
    if (!test(get(config, dotted))) return `${prefix} lacks the value "${dotted}".`;
  }
  const frameNames = [];
  for (const [i, frame] of config.frames.entries()) {
    if (!isObject(frame) || !isString(frame.name)) return `${prefix} lacks the value "frames.${i}.name".`;
    if (!isNumber(frame.batch)) return `${prefix} lacks the value "frames.${i}.batch".`;
    if (!isString(frame.mode)) return `${prefix} lacks the value "frames.${i}.mode".`;
    if (typeof frame.redPush !== "boolean") return `${prefix} lacks the value "frames.${i}.redPush".`;
    frameNames.push(frame.name);
  }
  for (const [batch, entry] of Object.entries(config.batches)) {
    if (!isObject(entry) || !Array.isArray(entry.inputFrames)) return `${prefix} lacks the value "batches.${batch}.inputFrames".`;
    for (const name of entry.inputFrames) {
      if (!frameNames.includes(name)) return `${prefix} names the frame "${name}" at "batches.${batch}.inputFrames", which is not in the frame list.`;
    }
  }
  if (!frameNames.includes(config.referenceGif.frame)) {
    return `${prefix} names the frame "${config.referenceGif.frame}" at "referenceGif.frame", which is not in the frame list.`;
  }
  for (const [frame, clips] of Object.entries(config.frameToClip)) {
    if (!frameNames.includes(frame)) return `${prefix} names the frame "${frame}" at "frameToClip.${frame}", which is not in the frame list.`;
    if (!Array.isArray(clips)) return `${prefix} lacks the value "frameToClip.${frame}".`;
  }
  for (const [clip, def] of Object.entries(config.clips)) {
    if (!isObject(def) || !Array.isArray(def.steps) || def.steps.length === 0) return `${prefix} lacks the value "clips.${clip}.steps".`;
    for (const [i, step] of def.steps.entries()) {
      const at = `clips.${clip}.steps.${i}`;
      if (!isObject(step) || !BLOCKS.includes(step.block)) {
        return `${prefix} uses the unknown block "${isObject(step) ? step.block : step}" in clip "${clip}".`;
      }
      const needs = {
        hold: [["frame", isString], ["ms", isNumber], ["stepMs", isNumber]],
        lost: [["ms", isNumber]],
        glitch: [["from", isString], ["to", isString], ["n", isNumber]],
        flash: [["from", isString], ["to", isString]],
        zoom: [["frame", isString], ["factor", isNumber]],
      }[step.block];
      for (const [key, test] of needs) {
        if (!test(step[key])) return `${prefix} lacks the value "${at}.${key}".`;
      }
      for (const key of ["frame", "from", "to"]) {
        if (step[key] !== undefined && !frameNames.includes(step[key])) {
          return `${prefix} names the frame "${step[key]}" at "${at}.${key}", which is not in the frame list.`;
        }
      }
    }
  }
  // Both directions of the frame-to-clip consistency check.
  const listed = {};
  for (const [frame, clips] of Object.entries(config.frameToClip)) {
    for (const clip of clips) (listed[clip] ||= []).push(frame);
  }
  const sequences = { ...Object.fromEntries(Object.entries(config.clips).map(([clip, def]) => [clip, framesOfSteps(def.steps)])) };
  sequences[config.referenceGif.name] = [config.referenceGif.frame];
  for (const [clip, frames] of Object.entries(listed)) {
    for (const frame of frames) {
      if (!(sequences[clip] ?? []).includes(frame)) {
        return `${prefix}: the frame-to-clip table lists "${frame}" for clip "${clip}", but the sequence of that clip does not use it.`;
      }
    }
  }
  for (const [clip, frames] of Object.entries(sequences)) {
    for (const frame of frames) {
      if (!(listed[clip] ?? []).includes(frame)) {
        return `${prefix}: clip "${clip}" uses frame "${frame}", but the frame-to-clip table does not list it for that clip.`;
      }
    }
  }
  return null;
}

/**
 * Read and validate the config on every call. Returns the config with a `root` and absolute `abs` paths.
 * Throws PlainError with the plain sentence of the design table when something is wrong.
 */
export function loadConfig(configPath) {
  const file = path.basename(configPath);
  const root = path.dirname(configPath);
  let text;
  try {
    text = fs.readFileSync(configPath, "utf8");
  } catch {
    throw new PlainError(`Media_Config not found: ${file} (looked in ${root}).`);
  }
  let config;
  try {
    config = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new PlainError(`Media_Config ${file} is not valid JSON: ${error.message}.`);
  }
  if (!isObject(config)) throw new PlainError(`Media_Config ${file} is not valid JSON: the top level is not an object.`);
  const problem = problemOf(config, file);
  if (problem) throw new PlainError(problem);
  const at = (relative) => path.resolve(root, relative);
  const abs = {
    root,
    frameFolder: at(config.paths.frameFolder),
    clipFolder: at(config.paths.clipFolder),
    scratchFolder: at(config.paths.scratchFolder),
    promptFile: at(config.paths.promptFile),
    fontFolder: at(config.paths.fontFolder),
    manifest: at(config.paths.manifest),
    fontRegular: path.join(at(config.paths.fontFolder), config.fonts.regular),
    fontBold: path.join(at(config.paths.fontFolder), config.fonts.bold),
  };
  return { ...config, root, abs, file };
}

/** Frame names in list order. */
export const frameNames = (config) => config.frames.map((frame) => frame.name);

/** Clip names in config order (the ten clips). */
export const clipNames = (config) => Object.keys(config.clips);

/** Path relative to the Project_Root with forward slashes. */
export const relativeToRoot = (config, absolute) => path.relative(config.root, absolute).split(path.sep).join("/");
