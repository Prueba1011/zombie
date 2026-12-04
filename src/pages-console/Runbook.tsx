"use client";

import { usePageState } from "@/lib/state/hooks";
import { navigate } from "@/lib/state/router";
import { completedStepCount, currentStep, isStepDone } from "@/lib/state/runbook";
import { PAGE_HEADS, RUNBOOK } from "@/story/copy";
import {
  RUNBOOK_INTRO,
  RUNBOOK_ORDER_NOTE,
  RUNBOOK_REFERENCE,
  RUNBOOK_STEPS,
  RUNBOOK_STEP9_BY_S0001,
} from "@/story/runbook";
import { CheckIcon } from "@/ui/icons";
import { Button, Card, PageHead } from "@/ui/primitives";
import styles from "./pages.module.css";

export default function RunbookPage() {
  const state = usePageState();
  const head = PAGE_HEADS.runbook;
  const completed = completedStepCount(state);
  const percent = Math.round((completed / 9) * 100);
  const current = currentStep(state);

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />
      <Card>
        <p>{RUNBOOK_INTRO}</p>
        <p className={styles.callout} style={{ marginTop: 14 }}>
          {RUNBOOK_ORDER_NOTE}
        </p>
        <div className={styles.progressHead} style={{ marginTop: 18 }}>
          <span>{RUNBOOK.progress(completed)}</span>
          <span>{percent}%</span>
        </div>
        <div className={styles.progressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Runbook progress">
          <div className={styles.progressFill} style={{ width: `${percent}%` }} />
        </div>
        <ol className={styles.timeline}>
          {RUNBOOK_STEPS.map((step) => {
            const done = isStepDone(state, step.number);
            const isCurrent = step.number === current;
            const byS0001 = step.number === 9 && state.step9.byS0001;
            return (
              <li
                key={step.number}
                className={styles.stepItem}
                data-step={step.number}
                data-done={done ? "true" : "false"}
                data-current={isCurrent ? "true" : "false"}
              >
                <span className={`${styles.circle} ${done ? styles.circleDone : ""} ${isCurrent ? styles.circleCurrent : ""}`}>
                  {done ? <CheckIcon size={16} /> : step.number}
                </span>
                <div>
                  <div className={styles.stepModule}>
                    {step.module}
                    <span className="sr-only">{done ? " (done)" : isCurrent ? " (current step)" : ""}</span>
                  </div>
                  <div className={styles.stepText}>{step.text}</div>
                  {byS0001 ? <div className={styles.stepNote}>{RUNBOOK_STEP9_BY_S0001}</div> : null}
                </div>
                <div>
                  {step.openTarget ? (
                    <Button small onClick={() => navigate(step.openTarget as string)} aria-label={`Open ${step.module}`}>
                      {RUNBOOK.open}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card title={RUNBOOK.referenceTitle}>
        <p className={styles.stepText}>{RUNBOOK_REFERENCE}</p>
      </Card>
    </>
  );
}
