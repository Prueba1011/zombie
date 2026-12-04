import {
  registerBaseHandler,
  registerEventSpec,
  registerInterceptor,
  type BaseHandler,
  type Interceptor,
} from "@/lib/state/action-dispatcher";
import { store } from "@/lib/state/store";
import { VISUAL_CHECK } from "@/story/camera/visualCheckCopy";
import type { CameraStage } from "@/story/camera/stages";
import { moveStageTo, startCameraSequence } from "./stageMachine";

/**
 * The frame number that Refresh frame writes and the visual check shows: one more than the
 * stage the press moves to, with the move capped at stage 3. `stage` is the stage before the press.
 */
export function nextFrameNumber(stage: number): number {
  return Math.min(stage + 1, 3) + 1;
}

/** Once the sequence has started, Refresh frame does nothing: no Event, no Notification, no stage change. */
const refreshFrameInterceptor: Interceptor = (ctx) => {
  if (store.getState().sequenceStarted) ctx.cancel();
};

/** Runs after the dispatcher has written the CAM Event, so the Event comes before the stage change. */
const refreshFrameHandler: BaseHandler = () => {
  const target = Math.min(store.getState().cameraStage + 1, 3) as CameraStage;
  moveStageTo(target);
  if (target === 3) startCameraSequence();
};

export function registerRefreshFrame(): void {
  registerEventSpec("refreshFrame", {
    describe: () => ({
      code: "CAM",
      station: VISUAL_CHECK.station,
      value: "",
      ref: `frame ${nextFrameNumber(store.getState().cameraStage)}`,
    }),
  });
  registerInterceptor("refreshFrame", refreshFrameInterceptor);
  registerBaseHandler("refreshFrame", refreshFrameHandler);
}
