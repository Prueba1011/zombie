"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function AlertsPage() {
  const head = PAGE_HEADS["alerts"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}