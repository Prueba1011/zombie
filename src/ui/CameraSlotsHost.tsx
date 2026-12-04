"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { firstVisit } from "@/lib/camera/feed";
import { useRoute } from "@/lib/state/router";
import { CAMERA_BELOW_SLOT_ID, CAMERA_LIVE_SLOT_ID } from "./CameraSlot";
import { LiveTile } from "./LiveTile";
import { VideoAnalyticsList } from "./VideoAnalyticsList";
import { VisualCheck } from "./VisualCheck";

interface SlotNodes {
  live: HTMLElement;
  below: HTMLElement;
}

/**
 * Fills the two empty containers of the Stations Page with the camera. Nothing renders on any
 * other route, so the tile, the analytics list and the visual check exist in the DOM only on the
 * Stations Page. The first time the page shows, the feed starts.
 */
export function CameraSlotsHost() {
  const route = useRoute();
  const onStations = route === "#/stations";
  const [nodes, setNodes] = useState<SlotNodes | null>(null);

  // The Stations Page has committed its two empty containers by the time a layout effect runs.
  useLayoutEffect(() => {
    if (!onStations) {
      setNodes(null);
      return;
    }
    const live = document.getElementById(CAMERA_LIVE_SLOT_ID);
    const below = document.getElementById(CAMERA_BELOW_SLOT_ID);
    setNodes(live && below ? { live, below } : null);
  }, [onStations]);

  const active = onStations ? nodes : null;

  // Runs after the tile has mounted and subscribed to the glitch signal.
  useEffect(() => {
    if (active) firstVisit();
  }, [active]);

  if (!active) return null;
  return (
    <>
      {createPortal(<LiveTile />, active.live)}
      {createPortal(
        <>
          <VideoAnalyticsList />
          <VisualCheck />
        </>,
        active.below,
      )}
    </>
  );
}
