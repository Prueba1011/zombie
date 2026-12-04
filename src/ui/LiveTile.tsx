"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeGlitch } from "@/lib/camera/stageMachine";
import { useActiveClipMount } from "@/lib/camera/useActiveClipMount";
import { dispatch } from "@/lib/state/action-dispatcher";
import { useStoreState } from "@/lib/state/hooks";
import { LIVE_TILE } from "@/story/camera/alertCopy";
import { STAGE_GLITCH_MS } from "@/story/camera/stages";
import { Button } from "./primitives";
import styles from "./camera.module.css";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The second tile of the camera card: the live video, a red LIVE badge, the caption and the
 * Refresh frame button. While the Camera_Alert is open the video is in the alert and the tile
 * says so in its place.
 */
export function LiveTile() {
  const { cameraAlertOpen } = useStoreState();
  const videoRef = useRef<HTMLDivElement>(null);
  const [glitchRun, setGlitchRun] = useState(0);

  useActiveClipMount(videoRef, !cameraAlertOpen);

  // The Stage_Glitch plays on the tile only, for 0.8 s, and never under reduced motion.
  useEffect(() => {
    let clear: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeGlitch(() => {
      if (prefersReducedMotion()) return;
      setGlitchRun((run) => run + 1);
      if (clear) clearTimeout(clear);
      clear = setTimeout(() => setGlitchRun(0), STAGE_GLITCH_MS + 200);
    });
    return () => {
      unsubscribe();
      if (clear) clearTimeout(clear);
    };
  }, []);

  return (
    <div className={styles.tile} data-live-tile="">
      <div className={styles.frame}>
        <div ref={videoRef} className={styles.video} />
        {cameraAlertOpen ? <div className={styles.inAlert}>{LIVE_TILE.inAlert}</div> : null}
        <span className={styles.badge}>{LIVE_TILE.badge}</span>
        {glitchRun > 0 ? (
          <span key={glitchRun} className={styles.glitch} data-stage-glitch="" aria-hidden="true" onAnimationEnd={() => setGlitchRun(0)} />
        ) : null}
      </div>
      <div className={styles.captionRow}>
        <span className={styles.caption}>{LIVE_TILE.caption}</span>
        <Button small onClick={() => dispatch("refreshFrame")}>
          {LIVE_TILE.refreshButton}
        </Button>
      </div>
    </div>
  );
}
