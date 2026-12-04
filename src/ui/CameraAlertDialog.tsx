"use client";

import { useEffect, useId, useRef } from "react";
import { onAcknowledge, onOpenStations } from "@/lib/camera/cameraAlert";
import { useActiveClipMount } from "@/lib/camera/useActiveClipMount";
import { useStoreState } from "@/lib/state/hooks";
import { ALERT_LINES_STAGE4, ALERT_LINES_STAGE5, CAMERA_ALERT } from "@/story/camera/alertCopy";
import { Button } from "./primitives";
import styles from "./cameraAlert.module.css";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The Camera_Alert over every Page. It renders only while the Store says it is open. */
export function CameraAlertDialog() {
  const { cameraAlertOpen } = useStoreState();
  return cameraAlertOpen ? <AlertDialog /> : null;
}

function AlertDialog() {
  const { cameraStage, sharedModalRequest } = useStoreState();
  const sharedOpen = sharedModalRequest !== null;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLDivElement>(null);
  const wasSharedOpen = useRef(sharedOpen);

  // While the alert is open it holds the video.
  useActiveClipMount(videoRef, true);

  function focusAcknowledge(): void {
    dialogRef.current?.querySelector<HTMLElement>("[data-alert-ack]")?.focus();
  }

  // On open the focus goes to Acknowledge, unless the Shared_Modal is open and keeps it.
  useEffect(() => {
    if (!sharedOpen) focusAcknowledge();
    // Opening is the only moment this runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When the Shared_Modal closes, the focus comes back to Acknowledge after the modal has returned its own.
  useEffect(() => {
    if (wasSharedOpen.current && !sharedOpen) queueMicrotask(focusAcknowledge);
    wasSharedOpen.current = sharedOpen;
  }, [sharedOpen]);

  const lines = cameraStage >= 5 ? ALERT_LINES_STAGE5 : ALERT_LINES_STAGE4;

  function onKeyDown(event: React.KeyboardEvent) {
    // No Escape close: the alert stays until a button is pressed.
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key !== "Tab") return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className={styles.backdrop} style={{ background: CAMERA_ALERT.backdrop }} data-camera-alert="">
      <div
        ref={dialogRef}
        className={styles.dialog}
        style={{ maxWidth: CAMERA_ALERT.maxWidthPx }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div className={styles.titleRow}>
          <span className={styles.dot} aria-hidden="true" />
          <h2 id={titleId} className={styles.title}>
            {CAMERA_ALERT.title}
          </h2>
          <span className={styles.stamp}>{CAMERA_ALERT.stamp}</span>
        </div>
        <div ref={videoRef} className={styles.video} />
        <div className={styles.lines} style={{ color: CAMERA_ALERT.lineColor }}>
          {lines.map((line) => (
            <div key={line} data-alert-line="">
              {line}
            </div>
          ))}
        </div>
        <div className={styles.buttons}>
          <Button onClick={onOpenStations}>{CAMERA_ALERT.openStationsButton}</Button>
          <Button variant="primary" data-alert-ack="" onClick={onAcknowledge}>
            {CAMERA_ALERT.acknowledgeButton}
          </Button>
        </div>
      </div>
    </div>
  );
}
