// Camera MCP server: four tools over standard input and output.
// Only MCP messages go to standard output; everything else goes to standard error.
import path from "node:path";
import { fileURLToPath } from "node:url";

// Rebind console.log before anything else can write to standard output.
console.log = (...args) => console.error(...args);

const { Server } = await import("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js");
const { CallToolRequestSchema, ListToolsRequestSchema } = await import("@modelcontextprotocol/sdk/types.js");
const { takeConfigArg, resolveConfigPath } = await import("./lib/config.mjs");
const { createContext, listToolDefinitions, callTool, shutdown } = await import("./lib/tools.mjs");
await import("./lib/ops.mjs");

const entryDir = path.dirname(fileURLToPath(import.meta.url));
const { configArg } = takeConfigArg(process.argv.slice(2));
const configPath = resolveConfigPath({ configArg, cwd: process.cwd(), entryDir });
const ctx = createContext({ configPath });

const server = new Server({ name: "camera", version: "1.0.0" }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: listToolDefinitions() }));
server.setRequestHandler(CallToolRequestSchema, async (request) =>
  callTool(ctx, request.params.name, request.params.arguments),
);

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  shutdown(ctx);
  process.exit(0);
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
process.stdin.on("end", stop);
process.stdin.on("close", stop);

await server.connect(new StdioServerTransport());
console.error(`camera server ready (config: ${configPath})`);
