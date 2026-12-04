"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function NotificationsPage() {
  const head = PAGE_HEADS["notifications"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}