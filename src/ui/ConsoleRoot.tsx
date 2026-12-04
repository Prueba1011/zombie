"use client";

import dynamic from "next/dynamic";

const Console = dynamic(() => import("@/ui/Console"), { ssr: false });

export default function ConsoleRoot() {
  return <Console />;
}
