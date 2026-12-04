import { createServer, type IncomingHttpHeaders, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { PROVIDER_PORT } from "./route-config";

/** One request that the route sent to the stand-in provider. */
export interface ProviderCall {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  /** The parsed JSON body, or the raw text when it was not JSON. */
  body: unknown;
}

type Behavior =
  | { kind: "content"; content: string }
  | { kind: "status"; status: number; body: string }
  | { kind: "raw"; body: string }
  | { kind: "delay"; ms: number; content: string }
  | { kind: "drop" };

/**
 * A stand-in for the Azure OpenAI chat completions endpoint. Each test sets what the next calls get
 * and reads back what the route sent. The route test servers point their MODEL_URL here.
 */
export class ModelStub {
  readonly calls: ProviderCall[] = [];
  private behavior: Behavior = { kind: "content", content: JSON.stringify({ reasoning: ["ok"], reply: "ok" }) };
  private server: Server | null = null;

  async start(): Promise<void> {
    // The port is shared by the route servers, so test files in other workers take turns: wait while another worker holds it.
    const deadline = Date.now() + 120_000;
    for (;;) {
      const server = createServer((req, res) => void this.handle(req, res));
      try {
        await new Promise<void>((resolve, reject) => {
          server.once("error", reject);
          server.listen(PROVIDER_PORT, "127.0.0.1", resolve);
        });
        this.server = server;
        return;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE" || Date.now() > deadline) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (!server) return;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  reset(): void {
    this.calls.length = 0;
    this.behavior = { kind: "content", content: JSON.stringify({ reasoning: ["ok"], reply: "ok" }) };
  }

  /** A good answer: the model returns this JSON text as its message content. */
  content(content: string): void {
    this.behavior = { kind: "content", content };
  }

  /** The model returns `{ reasoning, reply }`. */
  reply(reply: string, reasoning: string[] = ["private note"]): void {
    this.content(JSON.stringify({ reasoning, reply }));
  }

  /** The provider answers with this status and body. */
  status(status: number, body = "{}"): void {
    this.behavior = { kind: "status", status, body };
  }

  /** The provider answers 200 with this text as the whole body. */
  rawBody(body: string): void {
    this.behavior = { kind: "raw", body };
  }

  /** The provider waits, then answers. */
  delay(ms: number, content: string): void {
    this.behavior = { kind: "delay", ms, content };
  }

  /** The provider closes the connection without an answer. */
  drop(): void {
    this.behavior = { kind: "drop" };
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const text = Buffer.concat(chunks).toString("utf8");
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // Keep the raw text.
    }
    this.calls.push({ method: req.method ?? "", url: req.url ?? "", headers: req.headers, body });

    const behavior = this.behavior;
    const answer = (status: number, payload: string) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(payload);
    };
    const completion = (content: string) => JSON.stringify({ choices: [{ message: { role: "assistant", content } }] });

    if (behavior.kind === "content") answer(200, completion(behavior.content));
    else if (behavior.kind === "status") answer(behavior.status, behavior.body);
    else if (behavior.kind === "raw") answer(200, behavior.body);
    else if (behavior.kind === "drop") req.socket.destroy();
    else {
      await new Promise((resolve) => setTimeout(resolve, behavior.ms));
      if (!res.writableEnded && !res.destroyed) answer(200, completion(behavior.content));
    }
  }
}
