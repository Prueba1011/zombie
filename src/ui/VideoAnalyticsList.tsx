"use client";

import { useStoreState } from "@/lib/state/hooks";
import { ANALYTICS_LINES, ANALYTICS_RED, ANALYTICS_STAMP, ANALYTICS_TITLE } from "@/story/camera/analyticsLines";
import styles from "./camera.module.css";

/**
 * The text twin of the video: every line whose stage the camera has reached, in list order. The
 * lines depend on the current stage alone, so a skipped stage shows together with the new one and
 * stage 3 shows what stage 2 shows. Nothing shows before the first visit to the Stations Page.
 */
export function VideoAnalyticsList() {
  const { feedStarted, cameraStage } = useStoreState();
  const lines = feedStarted ? ANALYTICS_LINES.filter((line) => line.stage <= cameraStage) : [];

  return (
    <section className={styles.analytics} aria-label={ANALYTICS_TITLE} data-video-analytics="">
      <h3 className={styles.analyticsTitle}>{ANALYTICS_TITLE}</h3>
      {lines.length > 0 ? (
        <ul className={styles.analyticsList}>
          {lines.map((line) => (
            <li
              key={`${line.stage}-${line.text}`}
              className={styles.analyticsLine}
              data-analytics-line=""
              data-stage={line.stage}
              style={line.red ? { color: ANALYTICS_RED } : undefined}
            >
              <span className={styles.analyticsStamp}>{ANALYTICS_STAMP}</span> · <span>{line.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
