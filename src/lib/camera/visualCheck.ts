import { setVoiceTrigger } from "@/lib/engine/s0001Voice";
import { registerBaseHandler, registerEventSpec, type BaseHandler } from "@/lib/state/action-dispatcher";
import { notify, store, type ResultBlock } from "@/lib/state/store";
import { VISUAL_CHECK_NOTIFICATION } from "@/story/camera/notificationsCopy";
import {
  inletClearResult,
  obstructionReportLine,
  obstructionResult,
  VISUAL_CHECK,
  VISUAL_CHECK_TINT,
} from "@/story/camera/visualCheckCopy";
import { nextFrameNumber } from "./refreshFrame";
import { startCameraSequence } from "./stageMachine";
import { armMotionNotificationTimer } from "./timers";

function setVisualCheckResult(block: ResultBlock): void {
  store.update((draft) => {
    draft.visualCheckResult = block;
  });
}

/**
 * "Inlet clear": the Notification and the result carry the same text. The frame number comes from
 * the stage before this press starts the camera sequence.
 */
const inletClearHandler: BaseHandler = ({ event }) => {
  const frameNumber = nextFrameNumber(store.getState().cameraStage);
  const text = inletClearResult(event.id, frameNumber);
  notify(store, { ...VISUAL_CHECK_NOTIFICATION.inletClear, text });
  setVisualCheckResult({ tint: VISUAL_CHECK_TINT.clear, text });
  setVoiceTrigger("inletClear");
  startCameraSequence();
  armMotionNotificationTimer();
};

/**
 * "Report obstruction": the Notification comes first and holds the first line only. The result
 * block is written after it and adds the second line.
 */
const reportObstructionHandler: BaseHandler = ({ event }) => {
  notify(store, { ...VISUAL_CHECK_NOTIFICATION.obstruction, text: obstructionReportLine(event.id) });
  setVisualCheckResult({ tint: VISUAL_CHECK_TINT.obstructed, text: obstructionResult(event.id) });
  setVoiceTrigger("obstruction");
  startCameraSequence();
  armMotionNotificationTimer();
};

export function registerVisualCheck(): void {
  registerEventSpec("inletClear", {
    describe: () => ({ code: "VIS", station: VISUAL_CHECK.station, value: "", ref: VISUAL_CHECK.refClear }),
  });
  registerEventSpec("reportObstruction", {
    describe: () => ({ code: "VIS", station: VISUAL_CHECK.station, value: "", ref: VISUAL_CHECK.refObstructed }),
  });
  registerBaseHandler("inletClear", inletClearHandler);
  registerBaseHandler("reportObstruction", reportObstructionHandler);
}
