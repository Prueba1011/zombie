"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function RunbookPage() {
  const head = PAGE_HEADS["runbook"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}