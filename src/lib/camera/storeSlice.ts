import type { ResultBlock } from "@/lib/state/store";
import type { ClipName } from "@/story/camera/stages";

/** Camera stages 1 to 5 each record the time at which they were reached. */
export type StageTimeKey = 1 | 2 | 3 | 4 | 5;

export interface BeatSignals {
  /** The time at which Luis typed the last line of the beat `walk`. Set once by Field_Chat. */
  walk: number | null;
  /** The time at which Luis typed the last line of the beat `who`. Set once by Field_Chat. */
  who: number | null;
}

declare module "../state/store" {
  interface StoreState {
    /** Set at the first visit to the Stations Page. */
    feedStarted: boolean;
    /** The scheduler time of the first visit. */
    firstVisitTime: number | null;
    /** The scheduler time at which each stage was reached. */
    stageTimes: Partial<Record<StageTimeKey, number>>;
    sequenceStarted: boolean;
    sequenceStartTime: number | null;
    /** True from the start of an intro until it ends. Recomputed at every load. */
    introActive: boolean;
    /** The clip that the feed shows now. Recomputed at every load. */
    activeClip: ClipName | null;
    cameraAlertOpen: boolean;
    visualCheckResult: ResultBlock | null;
    /** The times at which a Motion_Notification is due, one per press of a visual check button. */
    motionDueTimes: number[];
    /** Pre-declared for Field_Chat, which writes each value once. */
    beatSignals: BeatSignals;
  }
}

/** The camera fields of the initial Store state. `cameraStage`, `luisGone` and `takeoverTime` come from the engine. */
export function createCameraSlice(): {
  feedStarted: boolean;
  firstVisitTime: number | null;
  stageTimes: Partial<Record<StageTimeKey, number>>;
  sequenceStarted: boolean;
  sequenceStartTime: number | null;
  introActive: boolean;
  activeClip: ClipName | null;
  cameraAlertOpen: boolean;
  visualCheckResult: ResultBlock | null;
  motionDueTimes: number[];
  beatSignals: BeatSignals;
} {
  return {
    feedStarted: false,
    firstVisitTime: null,
    stageTimes: {},
    sequenceStarted: false,
    sequenceStartTime: null,
    introActive: false,
    activeClip: null,
    cameraAlertOpen: false,
    visualCheckResult: null,
    motionDueTimes: [],
    beatSignals: { walk: null, who: null },
  };
}
