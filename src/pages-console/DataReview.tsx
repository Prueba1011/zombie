"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function DataReviewPage() {
  const head = PAGE_HEADS["data"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}