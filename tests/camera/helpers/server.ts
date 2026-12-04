// An MCP client over standard input and output against tools/camera-mcp/server.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SERVER_PATH, type TestProject } from "./project";

export type ToolResult = { isError: boolean; text: string; json: any };

/** The test process environment as plain strings, with PATH set to the given value (or kept). */
export function baseEnv(options: { path?: string } = {}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (/^path$/i.test(key)) continue;
    // the server must not inherit a Codex of the developer's session
    if (key === "CODEX_BIN") continue;
    env[key] = value;
  }
  env.PATH = options.path ?? process.env.PATH ?? process.env.Path ?? "";
  return env;
}

/** A folder that exists and holds nothing: a PATH with no tool in it. */
export function emptyPathFolder(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "empty path "));
}

/** The folder of an executable found on the current PATH. */
export function folderOf(executable: string): string {
  const separator = process.platform === "win32" ? ";" : ":";
  const extensions = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""];
  for (const folder of (process.env.PATH ?? process.env.Path ?? "").split(separator)) {
    for (const extension of extensions) {
      if (folder && fs.existsSync(path.join(folder, executable + extension))) return folder;
    }
  }
  throw new Error(`${executable} not found on PATH`);
}

export type RunningServer = {
  call: (tool: string, args?: Record<string, unknown>) => Promise<ToolResult>;
  waitForJob: (jobId: string, timeoutMs?: number) => Promise<any>;
  tools: () => Promise<string[]>;
  close: () => Promise<void>;
  stderr: () => string;
};

export async function startServer(options: {
  project?: Pick<TestProject, "configPath">;
  env?: Record<string, string>;
  args?: string[];
  command?: string;
  serverPath?: string;
}): Promise<RunningServer> {
  const args = [options.serverPath ?? SERVER_PATH, ...(options.args ?? (options.project ? ["--config", options.project.configPath] : []))];
  const transport = new StdioClientTransport({
    command: options.command ?? process.execPath,
    args,
    env: options.env ?? baseEnv(),
    stderr: "pipe",
  });
  let stderrText = "";
  const client = new Client({ name: "camera-test", version: "1.0.0" });
  await client.connect(transport);
  transport.stderr?.on("data", (chunk) => {
    stderrText += String(chunk);
  });

  const call = async (tool: string, toolArgs: Record<string, unknown> = {}): Promise<ToolResult> => {
    const result: any = await client.callTool({ name: tool, arguments: toolArgs });
    const text = result.content?.[0]?.text ?? "";
    let json: any;
    if (!result.isError) {
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
    }
    return { isError: Boolean(result.isError), text, json };
  };

  return {
    call,
    async waitForJob(jobId, timeoutMs = 240_000) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const status = await call("media_status", { jobId });
        if (status.isError) throw new Error(status.text);
        if (status.json.state !== "running") return status.json;
        if (Date.now() > deadline) throw new Error(`job ${jobId} still running after ${timeoutMs} ms`);
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    },
    async tools() {
      return (await client.listTools()).tools.map((tool) => tool.name);
    },
    async close() {
      await client.close();
    },
    stderr: () => stderrText,
  };
}
