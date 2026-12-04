import {
  applyResidentStep,
  RESIDENT_STATIONS,
  type ResidentStation,
} from "@/lib/data/liveValues";
import { localTime, store, type StoreState } from "@/lib/state/store";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import {
  PARENT_MESSAGE_NOTIFICATION,
  PARENT_MESSAGES,
  PARENT_NEW_INQUIRY_NOTIFICATION,
  PARENT_QUEUE_INITIAL,
  PARENT_TICKET,
  type ParentMessageId,
} from "@/story/engine/parentCopy";
import { TIMER } from "@/story/engine/timers";
import { raise } from "./helpers";
import type { LadderStep } from "./ladder";
import { registerTimerEffect, scheduler } from "./timerScheduler";

/** Adds one message to the Parent_Ticket and raises its Notification. */
function deliverParentMessage(id: ParentMessageId): void {
  const text = PARENT_MESSAGES[id];
  store.batch(() => {
    store.update((draft) => {
      const ticket = draft.tickets.find((t) => t.id === PARENT_TICKET.id);
      if (!ticket) return;
      ticket.messages.push({ sender: PARENT_TICKET.name, time: localTime(), text });
      ticket.typing = false;
      if (id === "pole") draft.engine.parent.poleDelivered = true;
    });
    raise({
      category: PARENT_MESSAGE_NOTIFICATION.category,
      title: PARENT_MESSAGE_NOTIFICATION.title,
      text,
      action: PARENT_MESSAGE_NOTIFICATION.action,
    });
  });
}

/** Takes the front message of the queue and delivers it. Returns false when the queue is empty. */
function deliverNext(): boolean {
  const queue = store.getState().engine.parent.queue;
  if (queue.length === 0) return false;
  const next = queue[0];
  store.batch(() => {
    store.update((draft) => {
      draft.engine.parent.queue = draft.engine.parent.queue.slice(1);
    });
    deliverParentMessage(next);
  });
  // The first message ends the typing line, so its timer has nothing left to do.
  scheduler.cancel(TIMER.parentFirstMessage.name);
  return true;
}

function parentTicket(state: StoreState) {
  return state.tickets.find((t) => t.id === PARENT_TICKET.id);
}

function poleIsDue(state: StoreState): boolean {
  // The Pole_Message never comes before Maria's first message.
  return (
    state.parentInquiryStarted &&
    (parentTicket(state)?.messages.length ?? 0) >= 1 &&
    state.cameraStage >= 1 &&
    !state.engine.parent.poleDelivered &&
    !state.engine.parent.queue.includes("pole")
  );
}

/** The Pole_Message goes in front of the ordinary messages that are still queued. */
function queuePoleIfDue(): void {
  if (!poleIsDue(store.getState())) return;
  store.update((draft) => {
    draft.engine.parent.queue = ["pole", ...draft.engine.parent.queue];
  });
}

function runFirstMessageTimer(): void {
  const state = store.getState();
  const ticket = state.tickets.find((t) => t.id === PARENT_TICKET.id);
  if (!ticket || !ticket.typing) return;
  deliverNext();
}

export function registerParentTimers(): void {
  registerTimerEffect(TIMER.parentFirstMessage.name, runFirstMessageTimer);
}

export const mariaLadderStep: LadderStep = {
  id: "maria",
  isDue(state: StoreState): boolean {
    return state.engine.tension >= LADDER_THRESHOLDS.maria;
  },
  relaxedIsDue(): boolean {
    return true;
  },
  fire(): void {
    store.batch(() => {
      store.update((draft) => {
        draft.tickets.push({
          id: PARENT_TICKET.id,
          name: PARENT_TICKET.name,
          role: PARENT_TICKET.role,
          open: true,
          typing: true,
          messages: [],
        });
        draft.parentInquiryStarted = true;
        draft.engine.parent.queue = [...PARENT_QUEUE_INITIAL];
      });
      raise({
        category: PARENT_NEW_INQUIRY_NOTIFICATION.category,
        title: PARENT_NEW_INQUIRY_NOTIFICATION.title,
        text: PARENT_NEW_INQUIRY_NOTIFICATION.text,
        action: PARENT_NEW_INQUIRY_NOTIFICATION.action,
      });
      scheduler.start(TIMER.parentFirstMessage.name, TIMER.parentFirstMessage.ms, undefined, { onLoad: "full" });
    });
  },
};

/** One Resident_Tick: the S1 to S5 values take one step and the next parent message arrives. */
export function runResidentTick(): void {
  store.batch(() => {
    store.update((draft) => {
      const current = {} as Record<ResidentStation, number>;
      for (const code of RESIDENT_STATIONS) current[code] = draft.liveValues[code];
      const next = applyResidentStep(current);
      for (const code of RESIDENT_STATIONS) draft.liveValues[code] = next[code];
    });
    // While Maria is still typing her first message, the 3 s timer delivers it, not the tick.
    if (parentTicket(store.getState())?.typing) return;
    queuePoleIfDue();
    deliverNext();
  });
}

/** The Endgame delivers every message that is still queued, the Pole_Message included when due. */
export function deliverAllRemainingParentMessages(): void {
  store.batch(() => {
    // Her first message goes out first, then the Pole_Message when it is due.
    if ((parentTicket(store.getState())?.messages.length ?? 0) === 0) deliverNext();
    queuePoleIfDue();
    while (deliverNext()) {
      // Each pass takes the front of the queue.
    }
  });
}
