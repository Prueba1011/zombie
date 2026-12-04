import { expect, type APIRequestContext, type APIResponse } from "@playwright/test";
import { CONFIGURED_ROUTE, DUMMY_API_KEY, DUMMY_PROVIDER_URL } from "./route-config";

/** A request body as the chat client builds it. */
export interface RouteRequestBody {
  question: string;
  facts: {
    phase: string;
    place: string;
    camera_now: string;
    analyst: string;
    inlet_check: string;
    already_typed: string[];
  };
  recent_chat: string[];
}

export function validBody(question = "Is the inlet clear?"): RouteRequestBody {
  return {
    question,
    facts: {
      phase: "at_van",
      place: "S6 site, Central Ave warehouses, west Fresno; the van is parked by the lot entrance",
      camera_now: "a face right at the lens",
      analyst: "remote analyst on DataOps session S-0013",
      inlet_check: "not done",
      already_typed: ["wait", "im still at the van"],
    },
    recent_chat: ["Luis Ortega: wait", "You: what do you see"],
  };
}

let counter = 0;

/** A client address that no other test uses, so that rate-limit counters never cross. */
const SALT = Math.floor(Math.random() * 200);

export function freshAddress(): string {
  counter += 1;
  return `10.${SALT}.${(counter >> 8) & 255}.${counter & 255}`;
}

export interface Seen {
  status: number;
  headers: Record<string, string>;
  text: string;
}

export async function seen(response: APIResponse): Promise<Seen> {
  return { status: response.status(), headers: response.headers(), text: await response.text() };
}

/** POSTs a body (an object is sent as JSON, a string as it is) with a client address. */
export async function post(
  request: APIRequestContext,
  body: unknown,
  address: string | null = freshAddress(),
  url: string = CONFIGURED_ROUTE,
): Promise<Seen> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (address !== null) headers["x-forwarded-for"] = address;
  const data = typeof body === "string" ? body : JSON.stringify(body);
  return seen(await request.post(url, { headers, data }));
}

/** No response, success or error, holds the key or the address of the provider. */
export function expectNoSecrets(response: Seen): void {
  const everything = `${response.text}\n${JSON.stringify(response.headers)}`;
  expect(everything).not.toContain(DUMMY_API_KEY);
  expect(everything).not.toContain(DUMMY_PROVIDER_URL);
  expect(everything).not.toContain("127.0.0.1:3100");
}

/** Every response has `Cache-Control: no-store`. */
export function expectNoStore(response: Seen): void {
  expect(response.headers["cache-control"]).toBe("no-store");
}

export function json(response: Seen): unknown {
  return JSON.parse(response.text);
}
