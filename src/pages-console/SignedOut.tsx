"use client";

import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";

export default function SignedOutPage() {
  const head = PAGE_HEADS["signed-out"];
  return <PageHead title={head.title} subtitle={head.subtitle} />;
}