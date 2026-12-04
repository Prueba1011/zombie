"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function OverviewPage() {
  const head = PAGE_HEADS["overview"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}