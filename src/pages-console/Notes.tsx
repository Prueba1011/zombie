"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function NotesPage() {
  const head = PAGE_HEADS["notes"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}