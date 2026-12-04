import { scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CHAT_TIMER, CHAT_TIMING } from "@/story/fieldchat/timings";
import { nowMs } from "./clock";
import { buildFacts, buildRecentChat, type ReplyRequest } from "./facts";
import { chooseFallback } from "./fallback";
import { armNudgeAfter } from "./nudge";
import { enqueue } from "./queue";
import { phaseOf, silentWindowOpen } from "./selectors";
import { startChatTimer } from "./timers";
import type { ChatMessage } from "./types";

interface PendingRequest {
  id: number;
  controller: AbortController;
  deadline: number;
  question: string;
}

/** The requests that wait for the route. In memory only: a reload drops them. Requirement 18.9. */
const pending = new Map<number, PendingRequest>();
let nextRequestId = 1;

// A page that is unloading aborts its requests. That abort is not a failure of the route: a reload
// drops a reply that is still on its way, with no fallback.
let unloading = false;
if (typeof window !== "undefined") {
  const markUnloading = () => {
    unloading = true;
  };
  window.addEventListener("pagehide", markUnloading);
  window.addEventListener("beforeunload", markUnloading);
}

/**
 * A result that arrives in the Silent_Window, after the Takeover, after the Transfer or while the
 * page unloads is dropped.
 */
function resultIsDropped(): boolean {
  if (unloading) return true;
  const state = store.getState();
  return state.transferredSession.active || state.takeoverTime !== null || silentWindowOpen(state);
}

/** Keeps "chat-reply-timeout" on the earliest deadline, or cancels it when nothing waits. */
function armTimeout(): void {
  if (pending.size === 0) {
    scheduler.cancel(CHAT_TIMER.replyTimeout);
    return;
  }
  const earliest = Math.min(...[...pending.values()].map((request) => request.deadline));
  startChatTimer(CHAT_TIMER.replyTimeout, Math.max(0, earliest - nowMs()));
}

function settle(id: number): PendingRequest | undefined {
  const request = pending.get(id);
  if (!request) return undefined;
  pending.delete(id);
  armTimeout();
  return request;
}

function onReply(id: number, text: string): void {
  const request = settle(id);
  if (!request || resultIsDropped()) return;
  enqueue([{ text, source: "live" }]);
  armNudgeAfter(text);
}

function onFailure(id: number): void {
  const request = settle(id);
  if (!request) return;
  request.controller.abort();
  if (resultIsDropped()) return;
  // The Phase is the one that holds at the moment of the failure. Requirement 19.12.
  enqueue([{ text: chooseFallback(request.question, phaseOf(store.getState())), source: "fallback" }]);
}

/**
 * Sends the question of the Visitor to the route. `recentBefore` is the log as it was before the
 * message of the request was added. The reply, or a fallback, joins the end of the typing queue.
 */
export function startLiveReply(question: string, recentBefore: readonly ChatMessage[]): void {
  const request: ReplyRequest = {
    question,
    facts: buildFacts(store.getState()),
    recent_chat: buildRecentChat(recentBefore),
  };
  const id = nextRequestId;
  nextRequestId += 1;
  const controller = new AbortController();
  pending.set(id, { id, controller, deadline: nowMs() + CHAT_TIMING.replyTimeoutMs, question });
  armTimeout();

  void (async () => {
    let reply: string | null = null;
    try {
      const response = await fetch("/api/field-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      if (response.status === 200) {
        const body: unknown = await response.json();
        const candidate = (body as { reply?: unknown } | null)?.reply;
        if (typeof candidate === "string" && candidate.trim() !== "") reply = candidate.trim();
      }
    } catch {
      reply = null;
    }
    if (reply !== null) onReply(id, reply);
    else onFailure(id);
  })();
}

/** The effect of "chat-reply-timeout": every request past its deadline fails over to a fallback. */
export function failDueRequests(): void {
  const now = nowMs();
  let due = [...pending.values()].filter((request) => request.deadline <= now);
  // The timer ended, so the earliest request is due even if the clock reads slightly early.
  if (due.length === 0 && pending.size > 0) {
    due = [[...pending.values()].sort((a, b) => a.deadline - b.deadline)[0]];
  }
  store.batch(() => {
    for (const request of due) onFailure(request.id);
  });
}

/** Aborts every request and forgets it, with no fallback. Used at the Takeover and the Transfer. */
export function dropAllPending(): void {
  for (const request of pending.values()) request.controller.abort();
  pending.clear();
  scheduler.cancel(CHAT_TIMER.replyTimeout);
}

export function hasPendingRequests(): boolean {
  return pending.size > 0;
}
