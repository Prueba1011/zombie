"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function InboxPage() {
  const head = PAGE_HEADS["inbox"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}