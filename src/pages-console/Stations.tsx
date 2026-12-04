"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function StationsPage() {
  const head = PAGE_HEADS["stations"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}