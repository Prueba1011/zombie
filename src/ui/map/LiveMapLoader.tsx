"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

const LiveMap = dynamic(() => import("./LiveMap"), { ssr: false });

/** Loads the Leaflet map in the browser only. */
export function LiveMapView(props: ComponentProps<typeof LiveMap>) {
  return <LiveMap {...props} />;
}
