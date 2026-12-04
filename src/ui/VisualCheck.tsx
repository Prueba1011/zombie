"use client";

import { dispatch } from "@/lib/state/action-dispatcher";
import { useStoreState } from "@/lib/state/hooks";
import { VISUAL_CHECK } from "@/story/camera/visualCheckCopy";
import { Button } from "./primitives";
import { ResultBlock } from "./ResultBlock";
import styles from "./camera.module.css";

/**
 * The visual check row: the instruction, the two buttons and the result. The result lives in the
 * Store, so a re-render of the Stations Page keeps it.
 */
export function VisualCheck() {
  const { visualCheckResult } = useStoreState();

  return (
    <div className={styles.check} data-visual-check="">
      <p className={styles.checkText}>{VISUAL_CHECK.instruction}</p>
      <div className={styles.checkButtons}>
        <Button onClick={() => dispatch("inletClear")}>{VISUAL_CHECK.inletClearButton}</Button>
        <Button variant="danger" onClick={() => dispatch("reportObstruction")}>{VISUAL_CHECK.reportObstructionButton}</Button>
      </div>
      {visualCheckResult ? <ResultBlock block={visualCheckResult} label={VISUAL_CHECK.resultLabel} /> : null}
    </div>
  );
}
