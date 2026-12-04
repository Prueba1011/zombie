// A stub that stands in for Codex: a wrapper that CODEX_BIN points at.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { REAL_ROOT } from "./project";

const STUB_SOURCE = String.raw`
import fs from "node:fs";
import { createRequire } from "node:module";
const args = process.argv.slice(2);
if (args[0] === "--version") {
  console.log("stub-codex 1.0");
  process.exit(0);
}
const require = createRequire(process.env.STUB_REPO_ROOT + "/package.json");
const sharp = require("sharp");
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const stdin = Buffer.concat(chunks).toString("utf8");
const record = process.env.STUB_CODEX_RECORD;
const listing = fs.readdirSync(process.cwd()).map((name) => ({ name, mtimeMs: fs.statSync(name).mtimeMs }));
if (record) {
  fs.writeFileSync(record, JSON.stringify({ stdin, cwd: process.cwd(), listing, args, startedAt: Date.now() }));
}
const mode = process.env.STUB_CODEX_MODE || "ok";
console.log("stub codex started in " + process.cwd());
if (process.env.CAMERA_TEST_SECRET) console.log("secret is " + process.env.CAMERA_TEST_SECRET);
await new Promise((resolve) => setTimeout(resolve, Number(process.env.STUB_CODEX_DELAY_MS || 600)));
if (mode === "hang") {
  setInterval(() => {}, 1000);
  await new Promise(() => {});
}
if (mode === "fail") {
  console.error("stub codex failing on purpose");
  process.exit(3);
}
const all = [...new Set(stdin.match(/\b(?:ref_day|night_\d|walk_\d|color_6)\b/g) || [])];
const closing = stdin.split("Only these files must be regenerated")[1];
const names = closing ? [...new Set(closing.match(/\b(?:ref_day|night_\d|walk_\d|color_6)(?=\.png)/g) || [])] : all;
const skip = mode.startsWith("skip:") ? mode.slice(5).split(",") : [];
const sizes = JSON.parse(process.env.STUB_CODEX_SIZES || "{}");
for (const name of names) {
  if (skip.includes(name)) continue;
  const [width, height] = sizes[name] || [1280, 720];
  const marker = 20;
  await sharp({ create: { width, height, channels: 3, background: { r: 40, g: 80, b: 120 } } })
    .composite([{ input: { create: { width: marker, height: marker, channels: 3, background: { r: 255, g: 255, b: 255 } } }, left: Math.floor((width - marker) / 2), top: Math.floor((height - marker) / 2) }])
    .png()
    .toFile(name + ".png");
  console.log("wrote " + name + ".png");
}
`;

export type Stub = { bin: string; dir: string; recordFile: string; cleanup: () => void };

/** Write the stub and its wrapper (a .cmd on Windows) into a folder of its own and return the path CODEX_BIN takes. */
export function makeStub(): Stub {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stub codex "));
  const script = path.join(dir, "stub-codex.mjs");
  fs.writeFileSync(script, STUB_SOURCE);
  const recordFile = path.join(dir, "record.json");
  let bin: string;
  if (process.platform === "win32") {
    bin = path.join(dir, "stub-codex.cmd");
    fs.writeFileSync(bin, `@echo off\r\n"${process.execPath}" "${script}" %*\r\n`);
  } else {
    bin = path.join(dir, "stub-codex.sh");
    fs.writeFileSync(bin, `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`, { mode: 0o755 });
  }
  return { bin, dir, recordFile, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

/** Environment values for a stub run. */
export function stubEnv(stub: Stub, mode = "ok", extra: Record<string, string> = {}) {
  return {
    CODEX_BIN: stub.bin,
    STUB_CODEX_MODE: mode,
    STUB_CODEX_RECORD: stub.recordFile,
    STUB_REPO_ROOT: REAL_ROOT,
    ...extra,
  };
}

export function readRecord(stub: Stub): { stdin: string; cwd: string; listing: { name: string; mtimeMs: number }[]; args: string[] } {
  return JSON.parse(fs.readFileSync(stub.recordFile, "utf8"));
}
