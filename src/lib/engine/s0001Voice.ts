import { store, type StoreState } from "@/lib/state/store";
import {
  OWN_LINES,
  POOL_LINES,
  RELOAD_LINE,
  type OwnLineTrigger,
  type PoolLine,
} from "@/story/engine/s0001Lines";
import { TIMER } from "@/story/engine/timers";
import { registerTimerEffect, scheduler } from "./timerScheduler";

export type { OwnLineTrigger };

type TerminalLineSink = (text: string) => void;

let sink: TerminalLineSink | null = null;

/**
 * Field_Chat registers the function that types a Terminal_Line for S-0001. Lines that were
 * ready before it registered are handed over at once.
 */
export function registerTerminalLineSink(next: TerminalLineSink): void {
  sink = next;
  flushPending();
}

function conditionHolds(line: PoolLine, state: StoreState): boolean {
  if (line.condition === "purgeApplied") return state.purgeExists;
  if (line.condition === "hasAssessment") return state.assessments.length > 0;
  return true;
}

/**
 * Picks the line for a recorded action: the action's own line when it is unused, else the next
 * unused pool line whose condition holds, else nothing. Marks the choice as used.
 */
export function selectLine(trigger: OwnLineTrigger | null, state: StoreState): string | null {
  const voice = state.engine.s0001Voice;
  if (trigger && !voice.usedOwnLines[trigger]) {
    store.update((draft) => {
      draft.engine.s0001Voice.usedOwnLines[trigger] = true;
    });
    return OWN_LINES[trigger];
  }
  for (let index = voice.usedPoolIndex; index < POOL_LINES.length; index += 1) {
    const line = POOL_LINES[index];
    if (!conditionHolds(line, state)) continue;
    store.update((draft) => {
      draft.engine.s0001Voice.usedPoolIndex = index + 1;
    });
    return line.text;
  }
  return null;
}

function enqueue(text: string): void {
  store.update((draft) => {
    draft.engine.s0001Voice.pendingQueue.push(text);
  });
}

/** Hands every ready line to Field_Chat, once the 8 s after the Takeover have passed. */
function flushPending(force = false): void {
  const voice = store.getState().engine.s0001Voice;
  if ((!voice.started && !force) || !sink || voice.pendingQueue.length === 0) return;
  const lines = [...voice.pendingQueue];
  store.update((draft) => {
    draft.engine.s0001Voice.pendingQueue = [];
  });
  for (const line of lines) sink(line);
}

/** A recorded action happened. After the Takeover it may bring one line of S-0001. */
export function onRecordedAction(trigger: OwnLineTrigger | null): void {
  const state = store.getState();
  if (state.takeoverTime === null || state.transferredSession.active) return;
  const line = selectLine(trigger, state);
  if (!line) return;
  enqueue(line);
  flushPending();
}

/**
 * Gives a line of S-0001 outright, in place of a pool line (the Endgame uses this). Without a
 * started voice the line waits in the queue.
 */
export function giveTerminalLine(text: string): void {
  enqueue(text);
  flushPending(true);
}

// A recorded action asks for a line after it has run, so the line sees the final state and the
// action can name its own line while it runs.
let actionPending = false;
let requestedTrigger: OwnLineTrigger | null = null;

/** The Record_Door calls this for every recorded action except LGO. */
export function noteRecordedAction(): void {
  if (actionPending) return;
  actionPending = true;
  queueMicrotask(() => {
    const trigger = requestedTrigger;
    actionPending = false;
    requestedTrigger = null;
    onRecordedAction(trigger);
  });
}

/** A recorded action names its own line: the note, the restoring Undo, the published alert, the visual check. */
export function setVoiceTrigger(trigger: OwnLineTrigger): void {
  requestedTrigger = trigger;
  queueMicrotask(() => {
    if (!actionPending) requestedTrigger = null;
  });
}

function startVoice(): void {
  store.update((draft) => {
    draft.engine.s0001Voice.started = true;
  });
  flushPending();
}

/** Arms the 8 s wait as soon as Site_Camera has set the Takeover time. */
export function watchTakeover(): void {
  const check = () => {
    const state = store.getState();
    if (state.takeoverTime === null || state.transferredSession.active) return;
    if (state.engine.s0001Voice.started || scheduler.isPending(TIMER.s0001VoiceStart.name)) return;
    scheduler.start(TIMER.s0001VoiceStart.name, TIMER.s0001VoiceStart.ms);
  };
  store.subscribe(check);
  check();
}

/** On load after the Takeover and before the Transfer, S-0001 gives the reload line once. */
export function giveReloadLineIfDue(): void {
  const state = store.getState();
  if (state.takeoverTime === null || state.transferredSession.active) return;
  giveTerminalLine(RELOAD_LINE);
}

export function registerVoice(): void {
  registerTimerEffect(TIMER.s0001VoiceStart.name, startVoice);
}
