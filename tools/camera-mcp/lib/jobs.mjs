// Job registry: ids, states, the 40-line log tail and the one-running-job rule.
import crypto from "node:crypto";
import { PlainError } from "./config.mjs";

const LOG_KEEP = 2000;
const TAIL = 40;

/** Replace every environment value of eight or more characters, except the Codex_Command, with [env]. */
export function redact(line, env = process.env) {
  const keep = env.CODEX_BIN;
  const values = [...new Set(Object.values(env))]
    .filter((value) => typeof value === "string" && value.length >= 8 && value !== keep)
    .sort((a, b) => b.length - a.length);
  let out = line;
  for (const value of values) {
    if (out.includes(value)) out = out.split(value).join("[env]");
  }
  return out;
}

export class Job {
  constructor(id, kind) {
    this.id = id;
    this.kind = kind;
    this.state = "running";
    this.startedAt = new Date().toISOString();
    this.endedAt = undefined;
    this.files = [];
    this.reason = undefined;
    this.lines = [];
    this.listeners = new Set();
  }

  /** Add one line (or several) to the log, redacted before it is stored. */
  log(text) {
    for (const raw of String(text).split(/\r?\n/)) {
      if (raw === "") continue;
      const line = redact(raw);
      this.lines.push(line);
      if (this.lines.length > LOG_KEEP) this.lines.shift();
      for (const listener of this.listeners) listener(line);
    }
  }

  /** Called with every new log line (used by the command line to stream the log). */
  onLine(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  tail() {
    return this.lines.slice(-TAIL);
  }

  succeed(files) {
    if (this.state !== "running") return;
    this.state = "succeeded";
    this.files = files;
    this.endedAt = new Date().toISOString();
  }

  fail(reason) {
    if (this.state !== "running") return;
    this.state = "failed";
    this.reason = reason;
    this.endedAt = new Date().toISOString();
  }

  /** The shape that media_status returns. */
  status() {
    const status = {
      jobId: this.id,
      kind: this.kind,
      state: this.state,
      startedAt: this.startedAt,
    };
    if (this.endedAt) status.endedAt = this.endedAt;
    status.logTail = this.tail();
    if (this.state === "succeeded") status.files = this.files;
    if (this.state === "failed") status.reason = this.reason;
    return status;
  }
}

export class JobRegistry {
  constructor() {
    this.jobs = new Map();
    this.sequence = 0;
  }

  /** The plain error that blocks a second start, or null. */
  runningError() {
    for (const job of this.jobs.values()) {
      if (job.state === "running") {
        return `Job ${job.id} is still running. Wait for it to finish with media_status before starting another.`;
      }
    }
    return null;
  }

  create(kind) {
    const blocked = this.runningError();
    if (blocked) throw new PlainError(blocked);
    this.sequence += 1;
    const id = `job-${this.sequence}-${crypto.randomBytes(2).toString("hex")}`;
    const job = new Job(id, kind);
    this.jobs.set(id, job);
    return job;
  }

  get(id) {
    return this.jobs.get(id);
  }
}
