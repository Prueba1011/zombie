"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function CompliancePage() {
  const head = PAGE_HEADS["compliance"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}