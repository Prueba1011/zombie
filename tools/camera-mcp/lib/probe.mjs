// Tool checks (Codex, ffmpeg, ffprobe) and a spawn helper that feeds a job log line by line.
import { spawn } from "node:child_process";

export const CHECK_TIMEOUT_MS = 10_000;

/** Codex_Command: CODEX_BIN of this process when not empty, else `codex`. Read from no other source. */
export function codexCommand(env = process.env) {
  return env.CODEX_BIN && env.CODEX_BIN.length > 0 ? env.CODEX_BIN : "codex";
}

export const missingMessage = {
  codex: (command) =>
    `Codex was not found (looked for "${command}"). generate_frames cannot run until Codex is installed or CODEX_BIN points to it.`,
  ffmpeg: () => "ffmpeg was not found on the PATH. build_clips cannot run until ffmpeg is installed.",
  ffprobe: () => "ffprobe was not found on the PATH. build_clips cannot run until ffprobe is installed.",
};

const foundMessage = {
  codex: (command) => `Codex was found ("${command}").`,
  ffmpeg: () => "ffmpeg was found on the PATH.",
  ffprobe: () => "ffprobe was found on the PATH.",
};

/** Quote a command for the shell. */
export const quote = (value) => `"${value}"`;

/** Stop a child and everything it started (a .cmd wrapper leaves grandchildren behind on Windows). */
export function killTree(child) {
  if (!child || child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", windowsHide: true });
    } catch {
      child.kill();
    }
  } else {
    child.kill("SIGKILL");
  }
}

/** Turns chunks of text into complete lines. */
export function lineSplitter(onLine) {
  let pending = "";
  return {
    write(chunk) {
      pending += chunk;
      const parts = pending.split(/\r?\n/);
      pending = parts.pop() ?? "";
      for (const part of parts) onLine(part);
    },
    end() {
      if (pending !== "") onLine(pending);
      pending = "";
    },
  };
}

/**
 * Run a command and resolve with { code, error, timedOut }. Output goes to onLine line by line.
 * `shell: true` takes one command string in `command` and no args.
 */
export function run(command, args, { cwd, shell = false, input, onLine, timeoutMs, env, onChild } = {}) {
  return new Promise((resolve) => {
    let child;
    let settled = false;
    let timedOut = false;
    let timer;
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ timedOut, ...result });
    };
    try {
      child = spawn(command, args, {
        cwd,
        shell,
        env,
        windowsHide: true,
        stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
      });
    } catch (error) {
      done({ code: null, error });
      return;
    }
    onChild?.(child);
    const out = lineSplitter((line) => onLine?.(line));
    const err = lineSplitter((line) => onLine?.(line));
    child.stdout.setEncoding("utf8").on("data", (chunk) => out.write(chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => err.write(chunk));
    child.on("error", (error) => done({ code: null, error }));
    child.on("close", (code) => {
      out.end();
      err.end();
      done({ code });
    });
    if (input !== undefined) {
      child.stdin.on("error", () => {});
      child.stdin.end(input);
    }
    if (timeoutMs) {
      timer = setTimeout(() => {
        timedOut = true;
        killTree(child);
        // `close` may never come when a grandchild holds the pipes; give up waiting shortly after the kill.
        setTimeout(() => done({ code: null }), 2000).unref();
      }, timeoutMs);
    }
  });
}

async function check(name, command, args, { shell, env }) {
  const result = await run(command, args, { shell, env, timeoutMs: CHECK_TIMEOUT_MS });
  return !result.error && !result.timedOut && result.code === 0;
}

/** Check Codex, ffmpeg and ffprobe at the same time. Each has 10 s; a check that does not finish counts as not found. */
export async function checkTools(env = process.env) {
  const command = codexCommand(env);
  const [codex, ffmpeg, ffprobe] = await Promise.all([
    check("codex", `${quote(command)} --version`, [], { shell: true, env }),
    check("ffmpeg", "ffmpeg", ["-version"], { shell: false, env }),
    check("ffprobe", "ffprobe", ["-version"], { shell: false, env }),
  ]);
  return [
    { name: "codex", found: codex, message: codex ? foundMessage.codex(command) : missingMessage.codex(command) },
    { name: "ffmpeg", found: ffmpeg, message: ffmpeg ? foundMessage.ffmpeg() : missingMessage.ffmpeg() },
    { name: "ffprobe", found: ffprobe, message: ffprobe ? foundMessage.ffprobe() : missingMessage.ffprobe() },
  ];
}

/** The Missing_Tool_Messages for the named tools that are not found; empty when all are found. */
export async function missingFor(names, env = process.env) {
  const tools = await checkTools(env);
  return tools.filter((tool) => names.includes(tool.name) && !tool.found).map((tool) => tool.message);
}
