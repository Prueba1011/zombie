import type { LadderStepId } from "@/story/engine/ladderCopy";
import type { MiniScareId } from "@/story/engine/miniScares";
import type { ParentMessageId } from "@/story/engine/parentCopy";
import type { OwnLineTrigger } from "@/story/engine/s0001Lines";

/** What a pending timer does when the console loads again. */
export type TimerOnLoad = "remaining" | "full" | "drop";

/** The data half of a pending timer. The effect lives in the scheduler's registry. */
export interface TimerRecord {
  name: string;
  /** `Date.now()` when the timer was armed. */
  startedAtMs: number;
  durationMs: number;
  /** Small JSON-safe payload that the effect receives. */
  context?: Record<string, unknown>;
  /** "remaining" (default) keeps the rest of the time, "full" restarts it, "drop" forgets it. */
  onLoad?: TimerOnLoad;
}

export interface PurgeState {
  /** Tension at the Validate series that applied the Purge. */
  tensionAtValidate: number | null;
  /** The VAL Event that applied the Purge. */
  valEventId: string | null;
  holdClosed: boolean;
  undoAttempts: number;
  restoredAt0300: boolean;
  purgeJob: { nextIndex: number; stopped: boolean };
}

export interface S0001VoiceState {
  usedOwnLines: Record<OwnLineTrigger, boolean>;
  /** Index of the next pool line to try. */
  usedPoolIndex: number;
  /** Lines selected and not yet handed to Field_Chat. */
  pendingQueue: string[];
  /** The 8 s wait after the Takeover has ended. */
  started: boolean;
  /** The reload line was already given for this load. */
  reloadLineGiven: boolean;
}

export interface EngineState {
  tension: number;
  heartbeatEverStarted: boolean;
  selfActs: { done: 0 | 1 | 2 | 3 };
  ladder: { fired: Record<LadderStepId, boolean> };
  quietTicksSinceHoldClosed: number;
  miniScares: Record<MiniScareId, boolean>;
  purge: PurgeState;
  note: { tensionAtFirstSave: number | null; overwritten: boolean };
  swap: { armed: boolean };
  parent: { queue: ParentMessageId[]; poleDelivered: boolean };
  s0001Voice: S0001VoiceState;
}

declare module "../state/store" {
  interface StoreState {
    engine: EngineState;
    /** The shared scheduler's pending timers. Site_Camera and Field_Chat use the same list. */
    timers: TimerRecord[];
    /** Owned by Site_Camera. Read-only here. */
    cameraStage: number;
    /** Owned by Field_Chat. Read-only here. */
    luisGone: boolean;
    /** Owned by Site_Camera. Read-only here. */
    takeoverTime: number | null;
  }
}

export function createEngineState(): EngineState {
  return {
    tension: 0,
    heartbeatEverStarted: false,
    selfActs: { done: 0 },
    ladder: {
      fired: { maria: false, purge: false, note: false, handoff: false, ghost: false, swap: false, mail: false, list: false },
    },
    quietTicksSinceHoldClosed: 0,
    miniScares: { inbox: false, dataReview: false, runbookUpdated: false, showReadings: false },
    purge: {
      tensionAtValidate: null,
      valEventId: null,
      holdClosed: false,
      undoAttempts: 0,
      restoredAt0300: false,
      purgeJob: { nextIndex: 0, stopped: false },
    },
    note: { tensionAtFirstSave: null, overwritten: false },
    swap: { armed: false },
    parent: { queue: [], poleDelivered: false },
    s0001Voice: {
      usedOwnLines: { obstruction: false, inletClear: false, note: false, undoRestore: false, publish: false },
      usedPoolIndex: 0,
      pendingQueue: [],
      started: false,
      reloadLineGiven: false,
    },
  };
}

/** The fields that the engine adds to the initial Store state. */
export function createEngineSlice(): {
  engine: EngineState;
  timers: TimerRecord[];
  cameraStage: number;
  luisGone: boolean;
  takeoverTime: number | null;
} {
  return { engine: createEngineState(), timers: [], cameraStage: 0, luisGone: false, takeoverTime: null };
}
