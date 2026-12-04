import type { NotificationCategory } from "@/lib/state/store";

export interface CameraNotificationCopy {
  category: NotificationCategory;
  title: string;
  text: string;
  stamp?: string;
}

/** The title and category of the two visual check Notifications. Their text is the result text. */
export const VISUAL_CHECK_NOTIFICATION = {
  inletClear: { category: "ok" as const, title: "Visual check recorded" },
  obstruction: { category: "warn" as const, title: "Obstruction reported" },
};

/** Created 1.5 s after each press of either visual check button. */
export const MOTION_NOTIFICATION: CameraNotificationCopy = {
  category: "bad",
  title: "CAM-S6-01 · motion at lens",
  text: "Motion detected 0.3 m from the camera. Frame 0005 captured.",
  stamp: "03:00",
};

export const STAGE4_NOTIFICATION: CameraNotificationCopy = {
  category: "bad",
  title: "CAM-S6-01 · object detected",
  text: "Video analytics: blade (0.91), carried by a person leaving zone A.",
  stamp: "03:00",
};

export const STAGE5_NOTIFICATION: CameraNotificationCopy = {
  category: "bad",
  title: "CAM-S6-01 · red liquid on inlet",
  text: 'Video analytics: red liquid on the S6 inlet, running down the pole. Text read on the enclosure: "S7". Station S7 resumed reporting.',
  stamp: "03:00",
};
