import { promises as fs } from "node:fs";
import path from "node:path";

// The only server code of the app. It asks the model for the next line of Luis and returns only
// `{ reply }`. The key and the provider address never leave this file.
export const runtime = "nodejs";
export const maxDuration = 30;

const PROVIDER_TIMEOUT_MS = 15_000;
const MAX_BODY_BYTES = 8192;
const MAX_QUESTION_CHARS = 500;
const MAX_FACT_CHARS = 500;
const MAX_ALREADY_TYPED = 8;
const MAX_RECENT_CHAT = 6;
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 600_000;
const RATE_SWEEP_SIZE = 500;
const PHASES = ["driving", "parked", "walking", "at_van", "hiding"] as const;

type Phase = (typeof PHASES)[number];

interface ReplyRequest {
  question: string;
  facts: {
    phase: Phase;
    place: string;
    camera_now: string;
    analyst: string;
    inlet_check: string;
    already_typed: string[];
  };
  recent_chat: string[];
}

// ---------------------------------------------------------------- responses

/** Every response, errors included, is JSON and is never cached. */
function respond(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

/** The only thing that is logged: the kind of the error and the status. */
function fail(kind: string, status: number, error: string, headers?: Record<string, string>): Response {
  console.error("field-chat", kind, status);
  return respond(status, { error }, headers);
}

// ---------------------------------------------------------------- rate limit

const counters = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: Request): string {
  const first = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return first === "" ? "unknown" : first;
}

/** Counts the request. Returns the seconds to wait when the address is over its limit, else null. */
function countRequest(key: string): number | null {
  const now = Date.now();
  if (counters.size > RATE_SWEEP_SIZE) {
    for (const [address, entry] of counters) if (entry.resetAt <= now) counters.delete(address);
  }
  const entry = counters.get(key);
  if (!entry || entry.resetAt <= now) {
    counters.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return null;
  }
  entry.count += 1;
  if (entry.count > RATE_LIMIT) return Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return null;
}

// ---------------------------------------------------------------- the request

/** Reads at most MAX_BODY_BYTES + 1 bytes, so a body that is too large is rejected without being read in full. */
async function readCapped(req: Request): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textsOf(value: unknown, max: number): string[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  return value.every((item) => typeof item === "string") ? (value as string[]) : null;
}

function shortText(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_FACT_CHARS ? value : null;
}

/** The shape of Requirement 22. Only the three known fields are kept, and `facts` is rebuilt from its six keys. */
function parseRequest(raw: unknown): ReplyRequest | null {
  if (!isObject(raw) || !isObject(raw.facts)) return null;
  const question = typeof raw.question === "string" ? raw.question.trim() : "";
  if (question.length < 1 || question.length > MAX_QUESTION_CHARS) return null;

  const facts = raw.facts;
  const phase = PHASES.find((candidate) => candidate === facts.phase);
  const place = shortText(facts.place);
  const cameraNow = shortText(facts.camera_now);
  const analyst = shortText(facts.analyst);
  const inletCheck = shortText(facts.inlet_check);
  const alreadyTyped = textsOf(facts.already_typed, MAX_ALREADY_TYPED);
  const recentChat = textsOf(raw.recent_chat, MAX_RECENT_CHAT);
  if (!phase || place === null || cameraNow === null || analyst === null || inletCheck === null) return null;
  if (!alreadyTyped || !recentChat) return null;

  return {
    question,
    facts: { phase, place, camera_now: cameraNow, analyst, inlet_check: inletCheck, already_typed: alreadyTyped },
    recent_chat: recentChat,
  };
}

// ---------------------------------------------------------------- the role prompt

let rolePrompt: string | null = null;

/** Read once per server instance. A failed read is not kept, so a later request tries again. */
async function loadRolePrompt(): Promise<string | null> {
  if (rolePrompt !== null) return rolePrompt;
  try {
    const file = await fs.readFile(path.join(process.cwd(), "assets/prompts/luis-role.md"));
    rolePrompt = file.toString("utf8");
    return rolePrompt;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- the provider

/** The reply of the model, trimmed, or null when the content is not a JSON object with a text reply. */
function replyFrom(providerBody: string): string | null {
  try {
    const payload: unknown = JSON.parse(providerBody);
    const choices = isObject(payload) ? payload.choices : undefined;
    const first: unknown = Array.isArray(choices) ? choices[0] : undefined;
    const message = isObject(first) ? first.message : undefined;
    const content = isObject(message) ? message.content : undefined;
    if (typeof content !== "string") return null;
    const parsed: unknown = JSON.parse(content);
    if (!isObject(parsed) || typeof parsed.reply !== "string") return null;
    const reply = parsed.reply.trim();
    return reply === "" ? null : reply;
  } catch {
    return null;
  }
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

export async function POST(req: Request): Promise<Response> {
  // 1. Count the request before anything else.
  const wait = countRequest(clientKey(req));
  if (wait !== null) return fail("rate_limited", 429, "rate_limited", { "retry-after": String(wait) });

  // 2. Read and validate.
  const raw = await readCapped(req);
  if (raw === null) return fail("invalid_request", 400, "invalid_request");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("invalid_request", 400, "invalid_request");
  }
  const request = parseRequest(json);
  if (!request) return fail("invalid_request", 400, "invalid_request");

  // 3. The configuration.
  const base = (process.env.MODEL_URL ?? "").replace(/\/+$/, "");
  const key = process.env.MODEL_API_KEY ?? "";
  const model = process.env.MODEL_NAME ?? "";
  if (base === "" || key === "" || model === "") return fail("not_configured", 503, "not_configured");

  // 4. The role prompt.
  const system = await loadRolePrompt();
  if (system === null) return fail("not_configured", 503, "not_configured");

  // 5. The provider call, as BRIEF section 8 gives it.
  let providerStatus: number;
  let providerBody: string;
  try {
    const response = await fetch(`${base}/openai/v1/chat/completions`, {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: JSON.stringify({ question: request.question, facts: request.facts, recent_chat: request.recent_chat }),
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2000,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    providerStatus = response.status;
    providerBody = await response.text();
  } catch (error) {
    return isTimeout(error) ? fail("timeout", 504, "timeout") : fail("provider_error", 502, "unavailable");
  }

  // 6. Interpret. Only `{ reply }` leaves this function, so `reasoning` never reaches the client.
  if (providerStatus !== 200) return fail("provider_status", 502, "unavailable");
  const reply = replyFrom(providerBody);
  if (reply === null) return fail("unusable_reply", 502, "unavailable");
  return respond(200, { reply });
}

/** Every other method: 405 with `Allow: POST`. */
export async function GET(): Promise<Response> {
  return respond(405, { error: "method_not_allowed" }, { allow: "POST" });
}
export const PUT = GET;
export const PATCH = GET;
export const DELETE = GET;
export const OPTIONS = GET;
export const HEAD = GET;
