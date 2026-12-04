"use client";

import { usePageState } from "@/lib/state/hooks";
import { PAGE_HEADS } from "@/story/copy";
import { PageHead } from "@/ui/primitives";
import { ResultBlock } from "@/ui/ResultBlock";
import styles from "./pages.module.css";

export default function SignedOutPage() {
  const state = usePageState();
  const head = PAGE_HEADS["signed-out"];
  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />
      <div className={styles.results} style={{ marginTop: 0 }}>
        <ResultBlock block={{ tint: "info", text: state.signedOut.resultText }} label="Logout result" />
      </div>
    </>
  );
}
