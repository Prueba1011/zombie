"use client";

import { useLayoutEffect, type RefObject } from "react";
import { useStoreState } from "@/lib/state/hooks";
import { mountClipInto, releaseClipsFrom } from "./videoPool";

/**
 * Keeps the video of the active clip inside `containerRef` while `enabled` is true. The Live_Tile
 * enables it while the Camera_Alert is closed and the alert enables it while it is open, so only
 * one container holds the video at a time. The move happens in the same task, so playback goes on.
 */
export function useActiveClipMount(containerRef: RefObject<HTMLElement | null>, enabled: boolean): void {
  const activeClip = useStoreState().activeClip;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // A container that does not hold the video now gives up the clip it held before.
    if (!enabled || activeClip === null) {
      releaseClipsFrom(container);
      return;
    }
    mountClipInto(container, activeClip);
  }, [containerRef, enabled, activeClip]);

  // When the container goes away, the video it holds leaves the document with it.
  useLayoutEffect(() => {
    const container = containerRef.current;
    return () => {
      if (container) releaseClipsFrom(container);
    };
  }, [containerRef]);
}
