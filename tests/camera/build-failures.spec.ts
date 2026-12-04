// build_clips failures and temporary files.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { makeProject, type TestProject } from "./helpers/project";
import { baseEnv, emptyPathFolder, startServer, type RunningServer } from "./helpers/server";

const FFMPEG_MISSING = "ffmpeg was not found on the PATH. build_clips cannot run until ffmpeg is installed.";
const FFPROBE_MISSING = "ffprobe was not found on the PATH. build_clips cannot run until ffprobe is installed.";

let project: TestProject;
let server: RunningServer | undefined;

test.afterEach(async () => {
  await server?.close();
  server = undefined;
  project?.cleanup();
});

test.describe("build_clips errors", () => {
  test("an unknown clip, missing frames, a wrong-size frame and a missing font give plain errors and start no job", { tag: "@core" }, async () => {
    project = await makeProject();
    server = await startServer({ project });

    const unknown = await server.call("build_clips", { clips: ["bogus"] });
    expect(unknown.isError).toBe(true);
    expect(unknown.text).toBe(
      'Unknown clip "bogus". Valid clips: in_0, in_1, in_2, in_4, in_5, night_2, night_3, night_4, night_6, color_6, ref_day.',
    );

    fs.rmSync(project.frameFile("night_2"));
    fs.rmSync(project.frameFile("night_3"));
    const one = await server.call("build_clips", { clips: ["in_1"] });
    expect(one.isError).toBe(true);
    expect(one.text).toBe("Missing frames: night_2 (needed by in_1), night_3 (needed by in_1). Generate them with generate_frames first.");
    const all = await server.call("build_clips");
    expect(all.text).toContain("night_2 (needed by in_0, in_1, night_2)");
    expect(all.text).toContain("night_3 (needed by in_1, in_2, night_3)");
    // a clip that does not need those frames is still refused only for its own frames: it starts a job
    const fine = await server.call("build_clips", { clips: ["night_6"] });
    expect(fine.isError).toBe(false);
    await server.waitForJob(fine.json.jobId);

    await sharp({ create: { width: 100, height: 100, channels: 3, background: "#333" } }).png().toFile(project.frameFile("night_4"));
    const wrong = await server.call("build_clips", { clips: ["night_4"] });
    expect(wrong.isError).toBe(true);
    expect(wrong.text).toContain(`${project.frameFile("night_4")} is 100x100, not 1280x720, so it counts as missing.`);
    expect(wrong.text).toContain("night_4 (needed by night_4)");

    const bold = path.join(project.root, "assets", "fonts", "JetBrainsMono-Bold.ttf");
    fs.rmSync(bold);
    const font = await server.call("build_clips", { clips: ["night_6"] });
    expect(font.isError).toBe(true);
    expect(font.text).toBe(`Font file missing: ${bold}.`);
  });

  test("ffmpeg and ffprobe not found give the plain messages and start no job", { tag: "@core" }, async () => {
    project = await makeProject();
    const empty = emptyPathFolder();
    server = await startServer({ project, env: { ...baseEnv({ path: empty }) } });
    try {
      const result = await server.call("build_clips", { clips: ["night_2"] });
      expect(result.isError).toBe(true);
      expect(result.text).toContain(FFMPEG_MISSING);
      expect(result.text).toContain(FFPROBE_MISSING);
      expect(fs.existsSync(project.clipFolder)).toBe(false);
    } finally {
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });

  test("an ffmpeg failure fails the job, names the clip and leaves the earlier file and its manifest entry unchanged", { tag: "@core" }, async () => {
    project = await makeProject();
    server = await startServer({ project });
    const good = await server.call("build_clips", { clips: ["night_2"] });
    expect((await server.waitForJob(good.json.jobId)).state).toBe("succeeded");
    const file = path.join(project.clipFolder, "night_2.mp4");
    const bytes = fs.readFileSync(file);
    const manifest = fs.readFileSync(project.manifestPath, "utf8");

    project.editConfig((config) => (config.encoding.extraArgs = ["-vf", "no_such_filter"]));
    const bad = await server.call("build_clips", { clips: ["night_2"] });
    expect(bad.isError).toBe(false);
    const done = await server.waitForJob(bad.json.jobId);
    expect(done.state).toBe("failed");
    expect(done.reason).toMatch(/^ffmpeg failed for clip night_2 \(exit code \d+\)\.$/);
    expect(done.logTail.join("\n").toLowerCase()).toContain("no_such_filter");
    expect(Buffer.compare(fs.readFileSync(file), bytes)).toBe(0);
    expect(fs.readFileSync(project.manifestPath, "utf8")).toBe(manifest);
  });
});

test.describe("temporary files", () => {
  // fixme: fails when the camera MCP tool tests run in parallel (shared temp folders); runs alone in the tools project.
  test.fixme("temporary files live in the system temp folder and are gone when the job ends, after a success and after a failure", { tag: "@core" }, async () => {
    project = await makeProject();
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "camera temp "));
    try {
      server = await startServer({
        project,
        env: { ...baseEnv(), TEMP: temp, TMP: temp, TMPDIR: temp },
      });
      const run = async (clips: string[]) => {
        const started = await server!.call("build_clips", { clips });
        expect(started.isError, started.text).toBe(false);
        let seen = false;
        for (;;) {
          if (fs.readdirSync(temp).some((name) => name.startsWith("camera-clips-"))) seen = true;
          const status = await server!.call("media_status", { jobId: started.json.jobId });
          if (status.json.state !== "running") return { seen, status: status.json };
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
      };

      const success = await run(["night_2", "ref_day"]);
      expect(success.status.state).toBe("succeeded");
      expect(success.seen).toBe(true);
      expect(fs.readdirSync(temp)).toEqual([]);

      project.editConfig((config) => (config.encoding.extraArgs = ["-vf", "no_such_filter"]));
      const failure = await run(["night_3"]);
      expect(failure.status.state).toBe("failed");
      expect(failure.seen).toBe(true);
      expect(fs.readdirSync(temp)).toEqual([]);

      // nothing else was left in the project root: only the config, assets, public and the tools folder
      expect(fs.readdirSync(project.root).sort()).toEqual(["assets", "camera-media.config.json", "public"]);
      expect(fs.readdirSync(project.clipFolder).sort()).toEqual(["manifest.json", "night_2.mp4", "ref_day.gif"]);
    } finally {
      await server?.close();
      server = undefined;
      fs.rmSync(temp, { recursive: true, force: true });
    }
  });
});
