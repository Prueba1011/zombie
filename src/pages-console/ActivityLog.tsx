"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function ActivityLogPage() {
  const head = PAGE_HEADS["activity"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}