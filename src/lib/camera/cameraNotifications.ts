import { notify, store } from "@/lib/state/store";
import {
  MOTION_NOTIFICATION,
  STAGE4_NOTIFICATION,
  STAGE5_NOTIFICATION,
  type CameraNotificationCopy,
} from "@/story/camera/notificationsCopy";

/** Every camera Notification goes through the Notification_API and carries no action. */
function raiseCameraNotification(copy: CameraNotificationCopy): void {
  notify(store, {
    category: copy.category,
    title: copy.title,
    text: copy.text,
    ...(copy.stamp ? { stamp: copy.stamp } : {}),
  });
}

/** "CAM-S6-01 · object detected", once, when stage 4 is reached. */
export function notifyStage4(): void {
  raiseCameraNotification(STAGE4_NOTIFICATION);
}

/** "CAM-S6-01 · red liquid on inlet", once, when stage 5 is reached. */
export function notifyStage5(): void {
  raiseCameraNotification(STAGE5_NOTIFICATION);
}

/** "CAM-S6-01 · motion at lens", 1.5 s after each press of a visual check button. */
export function raiseMotionNotification(): void {
  raiseCameraNotification(MOTION_NOTIFICATION);
}
