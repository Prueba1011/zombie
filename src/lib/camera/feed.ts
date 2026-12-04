import { scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CAMERA_TIMER, STAGE_CLIPS, type CameraStage } from "@/story/camera/stages";
import { requestGlitch } from "./stageMachine";
import { startIntro } from "./videoPool";

/**
 * Sets Feed_Started and the First_Visit_Time once and starts "camera-stage-1" for 6 s. There is
 * no other way to start the story: with no first visit no timer runs and the stage stays at 0.
 * Returns true when this call started the feed.
 */
export function startFeed(): boolean {
  if (store.getState().feedStarted) return false;
  store.batch(() => {
    const now = scheduler.now();
    store.update((draft) => {
      draft.feedStarted = true;
      draft.firstVisitTime = now;
    });
    scheduler.start(CAMERA_TIMER.stage1.name, CAMERA_TIMER.stage1.ms);
  });
  return true;
}

/**
 * The first render of the Stations Page: starts the feed, plays the intro of the current stage
 * (`in_0` at stage 0) and asks the Live_Tile for its one glitch without a stage change.
 */
export function firstVisit(): void {
  // After the Transfer the camera is still: the hold clip loops and nothing starts.
  if (store.getState().transferredSession.active) return;
  if (!startFeed()) return;
  const clips = STAGE_CLIPS[store.getState().cameraStage as CameraStage];
  startIntro(clips.intro, clips.hold);
  requestGlitch();
}
