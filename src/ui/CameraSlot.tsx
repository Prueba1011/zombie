import { memo } from "react";
import styles from "@/pages-console/pages.module.css";

export const CAMERA_LIVE_SLOT_ID = "camera-live-slot";
export const CAMERA_BELOW_SLOT_ID = "camera-below-slot";

/**
 * Empty container where Site_Camera mounts the live feed tile. It has no React children, so a
 * re-render of the Stations page never clears what Site_Camera places in it.
 */
export const CameraLiveSlot = memo(function CameraLiveSlot() {
  return <div id={CAMERA_LIVE_SLOT_ID} className={styles.slot} suppressHydrationWarning />;
});

/** Empty container under the two tiles for the analytics list, the visual check row and its result. */
export const CameraBelowSlot = memo(function CameraBelowSlot() {
  return <div id={CAMERA_BELOW_SLOT_ID} className={`${styles.slot} ${styles.slotBelow}`} suppressHydrationWarning />;
});
