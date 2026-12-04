import { store, type StoreState } from "@/lib/state/store";
import { BEAT_LINES, BEAT_ORDER } from "@/story/fieldchat/beats";
import { nowMs } from "./clock";
import { enqueue } from "./queue";
import type { BeatId } from "./types";

/** Whether the camera condition of a beat holds. `hello` and `dark` follow their own timers. */
function cameraAllows(beat: BeatId, state: StoreState): boolean {
  if (beat === "walk") return state.cameraStage >= 1;
  if (beat === "who") return state.cameraStage >= 2;
  if (beat === "panic") return state.cameraStage >= 4;
  return false;
}

/**
 * Adds the lines of a beat to the end of the queue and marks the beat released. A beat is released
 * once; no Event and no Notification is written and Tension is left alone. Requirement 10.14.
 */
export function releaseBeat(beat: BeatId): void {
  const state = store.getState();
  if (state.fieldChat.beats.released[beat] !== undefined || state.fieldChat.beats.dialogueEnded) return;
  store.batch(() => {
    const lines = BEAT_LINES[beat];
    enqueue(
      lines.map((text, index) => ({
        text,
        source: "beat" as const,
        beat,
        ...(index === lines.length - 1 ? { lastOfBeat: true } : {}),
      })),
    );
    const at = nowMs();
    store.update((draft) => {
      draft.fieldChat.beats.released[beat] = at;
    });
  });
}

/**
 * Releases, in the beat order, every beat whose camera condition holds. It stops at the first beat
 * that is neither released nor due, so a beat never comes before an earlier one. `hello` and `dark`
 * are released by their timers and so stop the loop until then.
 */
export function releaseDueBeats(): void {
  if (store.getState().fieldChat.beats.dialogueEnded) return;
  for (const beat of BEAT_ORDER) {
    const state = store.getState();
    if (state.fieldChat.beats.released[beat] !== undefined) continue;
    if (!cameraAllows(beat, state)) break;
    releaseBeat(beat);
  }
}

/**
 * The last line of a beat appeared. Records the end, writes the Beat_Signal of `walk` and `who`
 * once, and starts the Silence_Step after `dark`.
 */
export function onBeatEnd(beat: BeatId): void {
  const at = nowMs();
  store.update((draft) => {
    const chat = draft.fieldChat;
    if (chat.beats.ended[beat] === undefined) chat.beats.ended[beat] = at;
    if (beat === "walk" && draft.beatSignals.walk === null) draft.beatSignals.walk = at;
    if (beat === "who" && draft.beatSignals.who === null) draft.beatSignals.who = at;
    if (beat === "dark" && chat.silence === "idle") chat.silence = "waiting";
  });
}
