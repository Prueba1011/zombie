import { navigate } from "@/lib/state/router";
import { logEvent, store } from "@/lib/state/store";
import { CAMERA_ALERT } from "@/story/camera/alertCopy";

/**
 * Opens the Camera_Alert, or leaves it open when it already is. Every stage from 4 on calls this,
 * so the alert comes back at stage 5 even when the Visitor acknowledged it at stage 4. The dialog
 * reads the stage, so an open alert updates in place.
 */
export function openOrUpdateCameraAlert(): void {
  if (store.getState().cameraAlertOpen) return;
  store.update((draft) => {
    draft.cameraAlertOpen = true;
  });
}

/**
 * "Acknowledge" closes the alert and writes the ACK Event through `logEvent`, so Tension stays as
 * it is and Advance does not run. After the Transfer it closes the alert and writes nothing.
 */
export function onAcknowledge(): void {
  store.batch(() => {
    store.update((draft) => {
      draft.cameraAlertOpen = false;
    });
    if (store.getState().transferredSession.active) return;
    logEvent(store, {
      code: "ACK",
      session: "S-0013",
      station: CAMERA_ALERT.ack.station,
      value: CAMERA_ALERT.ack.value,
      ref: CAMERA_ALERT.ack.ref,
    });
  });
}

/** "Open Stations" closes the alert and opens the Stations Page. It writes no Event. */
export function onOpenStations(): void {
  store.update((draft) => {
    draft.cameraAlertOpen = false;
  });
  navigate("#/stations");
}
