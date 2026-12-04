// Run Codex in the scratch folder with the batch prompt on standard input.
import fs from "node:fs";
import path from "node:path";
import { codexCommand, killTree, missingMessage, quote, run } from "./probe.mjs";

function emptyFolder(folder) {
  fs.mkdirSync(folder, { recursive: true });
  for (const name of fs.readdirSync(folder)) fs.rmSync(path.join(folder, name), { recursive: true, force: true });
}

/**
 * Prepare the scratch folder and run Codex.
 * Resolves { ok: true, jobStart } or { ok: false, reason }.
 */
export async function runCodex({ job, ctx, config, prompt, copyNames }) {
  const scratch = config.abs.scratchFolder;
  emptyFolder(scratch);
  const jobStart = Date.now();
  const old = new Date(jobStart - 60_000);
  for (const name of copyNames) {
    const from = path.join(config.abs.frameFolder, `${name}.png`);
    if (!fs.existsSync(from)) continue;
    const to = path.join(scratch, `${name}.png`);
    fs.copyFileSync(from, to);
    fs.utimesSync(to, old, old);
  }

  const command = codexCommand(ctx.env);
  const args = config.codex.args.map((arg) => (/\s/.test(arg) ? quote(arg) : String(arg)));
  const commandLine = [quote(command), ...args].join(" ");
  job.log(`Starting Codex in ${scratch}`);

  let child;
  const stop = () => killTree(child);
  ctx.cleanups.add(stop);
  let result;
  try {
    result = await run(commandLine, [], {
      cwd: scratch,
      shell: true,
      input: prompt,
      onLine: (line) => job.log(line),
      timeoutMs: config.codex.timeoutMinutes * 60_000,
      env: ctx.env,
      onChild: (spawned) => {
        child = spawned;
      },
    });
  } finally {
    ctx.cleanups.delete(stop);
  }

  if (result.timedOut) return { ok: false, reason: `Codex did not finish within ${config.codex.timeoutMinutes} minutes.` };
  if (result.error || result.code === 127 || result.code === 9009) return { ok: false, reason: missingMessage.codex(command) };
  if (result.code !== 0) return { ok: false, reason: `Codex ended with exit code ${result.code}.` };
  return { ok: true, jobStart };
}
