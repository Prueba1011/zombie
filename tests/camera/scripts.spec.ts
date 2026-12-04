// The npm scripts `frames` and `clips`, run as `npm run` with --config and a stub Codex.
import fs from "node:fs";
import { spawn } from "node:child_process";
import { test, expect } from "@playwright/test";
import { makeProject, REAL_ROOT, type TestProject } from "./helpers/project";
import { makeStub, stubEnv, type Stub } from "./helpers/stub";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function runScript(script: "frames" | "clips", args: string[], project: TestProject, env: Record<string, string> = {}) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const quoted = [...args, "--config", project.configPath].map((arg) => `"${arg}"`);
    const child = spawn(`${npm} run ${script} --silent -- ${quoted.join(" ")}`, {
      cwd: REAL_ROOT,
      shell: true,
      env: { ...process.env, ...env },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
  });
}

let project: TestProject;
let stub: Stub | undefined;

test.afterEach(() => {
  stub?.cleanup();
  stub = undefined;
  project?.cleanup();
});

test.describe("npm run frames and clips", () => {
  test("clips builds the named clips, prints the log and the written files, and exits with 0", { tag: "@core" }, async () => {
    project = await makeProject();
    const result = await runScript("clips", ["night_2", "ref_day"], project);
    expect(result.code, result.stderr).toBe(0);
    const lines = result.stdout.split(/\r?\n/);
    expect(lines).toContain("Written files:");
    expect(lines).toContain("public/cam/night_2.mp4");
    expect(lines).toContain("public/cam/manifest.json");
    expect(lines).toContain("public/cam/ref_day.gif");
    expect(result.stdout).toContain("Clip night_2:");
    expect(fs.existsSync(`${project.clipFolder}/night_2.mp4`)).toBe(true);
  });

  // fixme: fails when the camera MCP tool tests run in parallel (shared temp folders and one job at a time).
  test.fixme("frames runs the batch with the stub, passes names on, and exits with 0", { tag: "@core" }, async () => {
    project = await makeProject({ frames: false });
    stub = makeStub();
    const all = await runScript("frames", ["1"], project, stubEnv(stub));
    expect(all.code, all.stderr).toBe(0);
    const lines = all.stdout.split(/\r?\n/);
    expect(lines).toContain("Written files:");
    for (const name of ["ref_day", "night_1", "night_2", "night_3", "night_4"]) expect(lines).toContain(`assets/cam-src/${name}.png`);

    const named = await runScript("frames", ["1", "night_2"], project, stubEnv(stub));
    expect(named.code, named.stderr).toBe(0);
    const written = named.stdout.split(/\r?\n/).filter((line) => line.startsWith("assets/cam-src/"));
    expect(written).toEqual(["assets/cam-src/night_2.png"]);
  });

  // fixme: fails when the camera MCP tool tests run in parallel (shared temp folders and one job at a time).
  test.fixme("a failing stub gives exit code 1 and the plain reason", { tag: "@core" }, async () => {
    project = await makeProject({ frames: false });
    stub = makeStub();
    const result = await runScript("frames", ["1"], project, stubEnv(stub, "fail"));
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("Codex ended with exit code 3.");
    expect(result.stdout).not.toContain("Written files:");
  });

  test("a missing frame gives exit code 1 and the plain error for clips", { tag: "@core" }, async () => {
    project = await makeProject();
    fs.rmSync(project.frameFile("night_2"));
    const result = await runScript("clips", ["in_1"], project);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("Missing frames: night_2 (needed by in_1). Generate them with generate_frames first.");
  });

  test("a plain error of Requirement 9 gives exit code 1", { tag: "@core" }, async () => {
    project = await makeProject({ frames: false });
    stub = makeStub();
    const result = await runScript("frames", ["9"], project, stubEnv(stub));
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Unknown batch "9". Valid batches are 1, 2 and 3.');
  });

  test("frames without a batch prints the usage line, starts no job and exits with 1", { tag: "@core" }, async () => {
    project = await makeProject({ frames: false });
    const result = await runScript("frames", [], project);
    expect(result.code).toBe(1);
    expect(result.stderr + result.stdout).toContain("Usage: npm run frames -- <batch: 1, 2 or 3> [frame names...]");
    expect(fs.existsSync(project.scratchFolder)).toBe(false);
  });
});
