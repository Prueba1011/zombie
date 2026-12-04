// The four MCP tools: definitions, argument handling and result shaping.
import fs from "node:fs";
import path from "node:path";
import { PlainError, loadConfig, frameNames, clipNames, relativeToRoot } from "./config.mjs";
import { JobRegistry } from "./jobs.mjs";
import { checkTools } from "./probe.mjs";

export const TOOL_DEFINITIONS = {
  generate_frames: {
    description:
      "Generate the camera frames of one batch with Codex into assets/cam-src/. Starts a job and returns its id at once; follow it with media_status.",
    inputSchema: {
      type: "object",
      properties: {
        batch: { type: ["integer", "string"], description: "Batch number: 1, 2 or 3." },
        names: { type: "array", items: { type: "string" }, description: "Optional frame names of that batch to regenerate." },
      },
      required: ["batch"],
      additionalProperties: false,
    },
  },
  build_clips: {
    description:
      "Build the camera clips, the reference GIF and public/cam/manifest.json from the frames. Starts a job and returns its id at once; follow it with media_status.",
    inputSchema: {
      type: "object",
      properties: {
        clips: { type: "array", items: { type: "string" }, description: "Optional clip names to build; ref_day names the GIF." },
      },
      additionalProperties: false,
    },
  },
  media_status: {
    description: "Return the state, the log tail and the written files (or the failure reason) of a job.",
    inputSchema: {
      type: "object",
      properties: { jobId: { type: "string", description: "Job id returned by generate_frames or build_clips." } },
      required: ["jobId"],
      additionalProperties: false,
    },
  },
  list_media: {
    description: "List the frames, clips and tools with modified times, stale flags and warnings. Changes no file.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
};

/** Handlers by tool name. Each takes (ctx, args) and returns a JSON-able value or throws PlainError. */
const handlers = {};

export const text = (value) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
export const failure = (message) => ({ isError: true, content: [{ type: "text", text: message }] });

/** One context per server or script run: where the config is and the job registry. */
export function createContext({ configPath, env = process.env }) {
  return { configPath, env, registry: new JobRegistry(), cleanups: new Set() };
}

/** Called when the server stops: stop children and remove temp folders, best effort. */
export function shutdown(ctx) {
  for (const cleanup of [...ctx.cleanups]) {
    try {
      cleanup();
    } catch {
      // best effort
    }
  }
}

export function listToolDefinitions() {
  return Object.keys(handlers).map((name) => ({ name, ...TOOL_DEFINITIONS[name] }));
}

export async function callTool(ctx, name, args) {
  const handler = handlers[name];
  if (!handler) return failure(`Unknown tool "${name}".`);
  try {
    return text(await handler(ctx, args && typeof args === "object" ? args : {}));
  } catch (error) {
    if (error instanceof PlainError) return failure(error.message);
    return failure(`Unexpected error: ${error?.message ?? error}`);
  }
}

export function registerHandler(name, handler) {
  handlers[name] = handler;
}

// ---------------------------------------------------------------------------------------------
// media_status

registerHandler("media_status", (ctx, args) => {
  const id = args.jobId;
  const job = typeof id === "string" ? ctx.registry.get(id) : undefined;
  if (!job) throw new PlainError(`No job with the id ${id}.`);
  return job.status();
});

// ---------------------------------------------------------------------------------------------
// list_media

function statOf(file) {
  try {
    const stat = fs.statSync(file);
    return { exists: true, modified: stat.mtime.toISOString(), mtimeMs: stat.mtimeMs };
  } catch {
    return { exists: false, modified: null, mtimeMs: 0 };
  }
}

/** The frames the frame-to-clip table lists for a clip, in frame-list order. */
export function framesFor(config, clip) {
  return frameNames(config).filter((frame) => (config.frameToClip[frame] ?? []).includes(clip));
}

registerHandler("list_media", async (ctx) => {
  const config = loadConfig(ctx.configPath);
  const warnings = [];
  const frames = frameNames(config).map((name) => {
    const file = path.join(config.abs.frameFolder, `${name}.png`);
    const { exists, modified, mtimeMs } = statOf(file);
    return { name, path: relativeToRoot(config, file), exists, modified, mtimeMs };
  });
  const frameByName = Object.fromEntries(frames.map((frame) => [frame.name, frame]));

  const entries = [
    ...clipNames(config).map((name) => ({ name, kind: "clip", file: path.join(config.abs.clipFolder, `${name}.mp4`) })),
    { name: config.referenceGif.name, kind: "gif", file: path.join(config.abs.clipFolder, config.referenceGif.file) },
  ];
  const clips = entries.map(({ name, kind, file }) => {
    const { exists, modified, mtimeMs } = statOf(file);
    const needed = framesFor(config, name);
    const missing = needed.filter((frame) => !frameByName[frame].exists);
    let stale = false;
    if (missing.length > 0) {
      warnings.push(`Clip ${name} cannot be compared or built: frame ${missing[0]} is missing.`);
    } else if (exists) {
      const newer = needed.find((frame) => frameByName[frame].mtimeMs > mtimeMs);
      if (newer) {
        stale = true;
        warnings.push(`Clip ${name} is stale: frame ${newer} is newer. Rebuild it with build_clips.`);
      }
    } else {
      warnings.push(`Clip ${name} is not built. Run build_clips.`);
    }
    return { name, kind, path: relativeToRoot(config, file), exists, modified, stale };
  });

  const tools = await checkTools(ctx.env);
  for (const tool of tools) if (!tool.found) warnings.push(tool.message);

  return {
    frames: frames.map(({ mtimeMs, ...rest }) => rest),
    clips,
    tools,
    warnings,
  };
});
