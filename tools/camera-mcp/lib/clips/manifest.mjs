// public/cam/manifest.json: { "<clip>": { durationMs, v } }, updated after every clip.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { publish } from "../publish.mjs";

/** First 8 hex characters of the SHA-256 of the file bytes. */
export function contentHash(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
}

/** Read the manifest; a missing or unreadable file counts as empty. */
export function readManifest(file, job) {
  if (!fs.existsSync(file)) return {};
  try {
    const value = JSON.parse(fs.readFileSync(file, "utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    job?.log(`The manifest ${file} could not be read and is treated as empty.`);
    return {};
  }
}

/** Write the manifest by replacing the file only when the new content is complete. */
export function writeManifest(file, manifest, tag) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "camera-manifest-"));
  try {
    const tempFile = path.join(temp, "manifest.json");
    fs.writeFileSync(tempFile, `${JSON.stringify(manifest, null, 2)}\n`);
    publish(tempFile, file, tag);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
