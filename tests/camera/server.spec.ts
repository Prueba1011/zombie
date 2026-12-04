// The camera server surface: registration, config errors, list_media and missing tools.
// Everything goes through the tools of an MCP client over standard input and output.
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { makeProject, REAL_ROOT, SERVER_PATH, CLIP_NAMES, FRAME_NAMES } from "./helpers/project";
import { makeStub, stubEnv } from "./helpers/stub";
import { baseEnv, emptyPathFolder, folderOf, startServer } from "./helpers/server";

const CODEX_MISSING = (command: string) =>
  `Codex was not found (looked for "${command}"). generate_frames cannot run until Codex is installed or CODEX_BIN points to it.`;
const FFMPEG_MISSING = "ffmpeg was not found on the PATH. build_clips cannot run until ffmpeg is installed.";
const FFPROBE_MISSING = "ffprobe was not found on the PATH. build_clips cannot run until ffprobe is installed.";

function listing(folder: string): string {
  if (!fs.existsSync(folder)) return "";
  return fs
    .readdirSync(folder)
    .sort()
    .map((name) => `${name}:${fs.statSync(path.join(folder, name)).mtimeMs}`)
    .join("|");
}

test.describe("camera server", () => {
  test("starts the way the registration entry does, lists four tools and reads the real project without changing it", { tag: "@core" }, async () => {
    const stub = makeStub();
    const before = [listing(path.join(REAL_ROOT, "assets", "cam-src")), listing(path.join(REAL_ROOT, "public", "cam"))];
    const server = await startServer({
      command: "node",
      serverPath: SERVER_PATH,
      args: [SERVER_PATH, "--config", path.join(REAL_ROOT, "camera-media.config.json")],
      env: { ...baseEnv(), ...stubEnv(stub) },
    });
    try {
      expect((await server.tools()).sort()).toEqual(["build_clips", "generate_frames", "list_media", "media_status"]);
      const result = await server.call("list_media");
      expect(result.isError).toBe(false);
      expect(result.json.frames.map((frame: any) => frame.name).sort()).toEqual([...FRAME_NAMES].sort());
      expect(result.json.frames.every((frame: any) => frame.exists)).toBe(true);
      const clips = result.json.clips.map((clip: any) => clip.name);
      expect(clips).toEqual([...CLIP_NAMES, "ref_day"]);
      expect(result.json.clips.find((clip: any) => clip.name === "ref_day").kind).toBe("gif");
      expect(result.json.tools.find((tool: any) => tool.name === "codex").found).toBe(true);
    } finally {
      await server.close();
      stub.cleanup();
    }
    const after = [listing(path.join(REAL_ROOT, "assets", "cam-src")), listing(path.join(REAL_ROOT, "public", "cam"))];
    expect(after).toEqual(before);
  });

  test("a missing, broken or inconsistent config gives a plain error that names the file and the value", { tag: "@core" }, async () => {
    const project = await makeProject({ frames: false });
    const server = await startServer({ project });
    try {
      // inconsistent: the table lists a frame the sequence does not use
      project.editConfig((config) => config.frameToClip.night_0.push("in_5"));
      let result = await server.call("list_media");
      expect(result.isError).toBe(true);
      expect(result.text).toContain("camera-media.config.json");
      expect(result.text).toContain('"night_0"');
      expect(result.text).toContain('"in_5"');

      // inconsistent the other way: a sequence uses a frame the table does not list
      project.editConfig((config) => {
        config.frameToClip.night_0 = ["in_0"];
        config.frameToClip.night_1 = [];
      });
      result = await server.call("list_media");
      expect(result.isError).toBe(true);
      expect(result.text).toContain('"in_0"');
      expect(result.text).toContain('"night_1"');

      // broken JSON
      fs.writeFileSync(project.configPath, "{ not json");
      result = await server.call("list_media");
      expect(result.isError).toBe(true);
      expect(result.text).toContain("camera-media.config.json");
      expect(result.text).toContain("not valid JSON");

      // missing file
      fs.rmSync(project.configPath);
      result = await server.call("list_media");
      expect(result.isError).toBe(true);
      expect(result.text).toContain("camera-media.config.json");
      expect(result.text).toContain("not found");

      // a missing value and an unknown block
      fs.copyFileSync(path.join(REAL_ROOT, "camera-media.config.json"), project.configPath);
      project.editConfig((config) => delete config.osd.title);
      result = await server.call("list_media");
      expect(result.text).toContain('"osd.title"');
      fs.copyFileSync(path.join(REAL_ROOT, "camera-media.config.json"), project.configPath);
      project.editConfig((config) => (config.clips.in_1.steps[0].block = "wobble"));
      result = await server.call("list_media");
      expect(result.text).toContain('"wobble"');
      expect(result.text).toContain('"in_1"');

      // fixing the file applies on the next call, without a restart
      fs.copyFileSync(path.join(REAL_ROOT, "camera-media.config.json"), project.configPath);
      result = await server.call("list_media");
      expect(result.isError).toBe(false);
    } finally {
      await server.close();
      project.cleanup();
    }
  });

  test("an unknown job id gives the plain error with the id as given", { tag: "@core" }, async () => {
    const project = await makeProject({ frames: false });
    const server = await startServer({ project });
    try {
      const result = await server.call("media_status", { jobId: "job-99 not-there" });
      expect(result.isError).toBe(true);
      expect(result.text).toBe("No job with the id job-99 not-there.");
    } finally {
      await server.close();
      project.cleanup();
    }
  });

  test("list_media words the missing tools exactly and reports none when the tools are found", { tag: "@core" }, async () => {
    const project = await makeProject();
    const empty = emptyPathFolder();
    const missing = await startServer({ project, env: { ...baseEnv({ path: empty }), CODEX_BIN: "no-such-codex-binary" } });
    try {
      const result = await missing.call("list_media");
      expect(result.isError).toBe(false);
      const byName = Object.fromEntries(result.json.tools.map((tool: any) => [tool.name, tool]));
      expect(byName.codex).toMatchObject({ found: false, message: CODEX_MISSING("no-such-codex-binary") });
      expect(byName.ffmpeg).toMatchObject({ found: false, message: FFMPEG_MISSING });
      expect(byName.ffprobe).toMatchObject({ found: false, message: FFPROBE_MISSING });
      for (const message of [CODEX_MISSING("no-such-codex-binary"), FFMPEG_MISSING, FFPROBE_MISSING]) {
        expect(result.json.warnings).toContain(message);
      }
    } finally {
      await missing.close();
      fs.rmSync(empty, { recursive: true, force: true });
    }

    const stub = makeStub();
    const found = await startServer({ project, env: { ...baseEnv(), ...stubEnv(stub) } });
    try {
      const result = await found.call("list_media");
      expect(result.json.tools.every((tool: any) => tool.found)).toBe(true);
      expect(result.json.warnings.filter((warning: string) => warning.includes("was not found"))).toEqual([]);
    } finally {
      await found.close();
      stub.cleanup();
      project.cleanup();
    }
  });

  test("list_media reports modified times, stale clips and missing frames", { tag: "@core" }, async () => {
    const project = await makeProject();
    const server = await startServer({ project });
    try {
      fs.mkdirSync(project.clipFolder, { recursive: true });
      const clip = path.join(project.clipFolder, "in_1.mp4");
      fs.writeFileSync(clip, "not a real clip");
      const old = new Date(Date.now() - 3_600_000);
      for (const name of FRAME_NAMES) fs.utimesSync(project.frameFile(name), old, old);
      const clipTime = new Date(Date.now() - 1_800_000);
      fs.utimesSync(clip, clipTime, clipTime);

      let result = await server.call("list_media");
      const frame = result.json.frames.find((entry: any) => entry.name === "night_2");
      const entry = result.json.clips.find((item: any) => item.name === "in_1");
      expect(frame.modified).toBe(fs.statSync(project.frameFile("night_2")).mtime.toISOString());
      expect(entry.modified).toBe(fs.statSync(clip).mtime.toISOString());
      expect(entry.stale).toBe(false);
      expect(result.json.clips.find((item: any) => item.name === "in_0")).toMatchObject({ exists: false, stale: false });
      expect(result.json.warnings).toContain("Clip in_0 is not built. Run build_clips.");
      expect(result.json.warnings.some((warning: string) => warning.startsWith("Clip in_1 is stale"))).toBe(false);

      // a frame made newer than its clip makes the clip stale
      const fresh = new Date();
      fs.utimesSync(project.frameFile("night_3"), fresh, fresh);
      result = await server.call("list_media");
      expect(result.json.clips.find((item: any) => item.name === "in_1").stale).toBe(true);
      expect(result.json.warnings).toContain("Clip in_1 is stale: frame night_3 is newer. Rebuild it with build_clips.");

      // a missing frame: the clip is not stale and the warning names the frame
      fs.rmSync(project.frameFile("night_3"));
      result = await server.call("list_media");
      expect(result.json.clips.find((item: any) => item.name === "in_1").stale).toBe(false);
      expect(result.json.warnings).toContain("Clip in_1 cannot be compared or built: frame night_3 is missing.");
      expect(result.json.frames.find((item: any) => item.name === "night_3").exists).toBe(false);
    } finally {
      await server.close();
      project.cleanup();
    }
  });

  test("the Codex command comes from the process environment only, never from .env.local", { tag: "@core" }, async () => {
    const project = await makeProject();
    const stub = makeStub();
    fs.writeFileSync(path.join(project.root, ".env.local"), `CODEX_BIN=${stub.bin}\n`);
    const server = await startServer({ project, env: { ...baseEnv({ path: folderOf("ffmpeg") }) } });
    try {
      const result = await server.call("list_media");
      const codex = result.json.tools.find((tool: any) => tool.name === "codex");
      expect(codex.found).toBe(false);
      expect(codex.message).toBe(CODEX_MISSING("codex"));
      expect(result.json.warnings).toContain(CODEX_MISSING("codex"));
    } finally {
      await server.close();
      stub.cleanup();
      project.cleanup();
    }
  });
});
