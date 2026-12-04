"use client";

import { classify, colorOf } from "@/lib/data/aqi";
import { formatMoney } from "@/lib/data/money";
import { networkPM25, type ResidentStation } from "@/lib/data/liveValues";
import { effectiveSeries, REPORT_DAY } from "@/lib/data/readings";
import { seriesCheckWith } from "@/lib/data/validator";
import { openTicketCount, usePageState } from "@/lib/state/hooks";
import { navigate } from "@/lib/state/router";
import { completedStepCount, isStepDone } from "@/lib/state/runbook";
import { assessmentsTotal } from "@/lib/state/store";
import { OVERVIEW, PAGE_HEADS } from "@/story/copy";
import { RUNBOOK_STEPS } from "@/story/runbook";
import { TERMINATION_THRESHOLD_DOLLARS } from "@/story/scheduleB";
import { SeriesLegend } from "@/ui/charts/Legend";
import { RadialChart } from "@/ui/charts/RadialChart";
import { LiveMapView } from "@/ui/map/LiveMapLoader";
import { Button, Card, CategoryPill, PageHead, Pill } from "@/ui/primitives";
import styles from "./pages.module.css";

function Kpi({ label, value, unit, sub, glow, id }: { label: string; value: string; unit?: string; sub: React.ReactNode; glow: string; id: string }) {
  return (
    <div className={styles.kpi} style={{ "--glow": glow } as React.CSSProperties} data-kpi={id}>
      <div className={styles.kpiLabel}>{label}</div>
      <div className={styles.kpiValue}>
        {value}
        {unit ? <span className={styles.kpiUnit}>{unit}</span> : null}
      </div>
      <div className={styles.kpiSub}>{sub}</div>
    </div>
  );
}

export default function OverviewPage() {
  const state = usePageState();
  const head = PAGE_HEADS.overview;

  const resident = {
    S1: state.liveValues.S1,
    S2: state.liveValues.S2,
    S3: state.liveValues.S3,
    S4: state.liveValues.S4,
    S5: state.liveValues.S5,
  } satisfies Record<ResidentStation, number>;
  const network = networkPM25(resident);
  const networkCategory = classify(Number.parseFloat(network));

  const completed = completedStepCount(state);
  const alertStatus = state.publishedAlerts.S6 ? OVERVIEW.kpi.published : completed >= 2 ? OVERVIEW.kpi.inProgress : OVERVIEW.kpi.notStarted;

  const open = openTicketCount(state);
  const total = assessmentsTotal(state);
  const contractGlow = total >= TERMINATION_THRESHOLD_DOLLARS ? "#dc2626" : total > 0 ? "#d97706" : "#059669";

  const s6Hours = effectiveSeries(state.seriesOverlay, "S6", REPORT_DAY);
  const s6Check = seriesCheckWith(state.seriesOverlay, REPORT_DAY, "S6");
  const mean = s6Check.valid && s6Check.dailyMean !== undefined ? String(s6Check.dailyMean) : "—";

  const percent = Math.round((completed / 9) * 100);
  const sharedSuffix = state.sharedControl ? OVERVIEW.sessions.sharedSuffix : "";

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle}>
        <Button variant="primary" onClick={() => navigate("#/runbook")}>
          {OVERVIEW.openRunbook}
        </Button>
      </PageHead>

      <div className={styles.kpiGrid}>
        <Kpi
          id="network"
          label={OVERVIEW.kpi.network}
          value={network}
          unit={OVERVIEW.kpi.unit}
          sub={<CategoryPill category={networkCategory} />}
          glow={colorOf(networkCategory)}
        />
        <Kpi id="daily" label={OVERVIEW.kpi.daily} value={alertStatus} sub={OVERVIEW.kpi.runbookSub(completed)} glow="#2563eb" />
        <Kpi
          id="inquiries"
          label={OVERVIEW.kpi.inquiries}
          value={String(open)}
          sub={open > 0 ? OVERVIEW.kpi.waiting : OVERVIEW.kpi.inboxClear}
          glow={open > 0 ? "#dc2626" : "#06b6d4"}
        />
        <Kpi
          id="contract"
          label={OVERVIEW.kpi.contract}
          value={total > 0 ? formatMoney(total) : OVERVIEW.kpi.goodStanding}
          sub={OVERVIEW.kpi.threshold}
          glow={contractGlow}
        />
      </div>

      <div className={styles.heroRow}>
        <Card title={OVERVIEW.mapCard.title} sub={OVERVIEW.mapCard.sub}>
          <LiveMapView liveValues={state.liveValues} parentInquiryStarted={state.parentInquiryStarted} size="overview" />
        </Card>
        <Card title={OVERVIEW.profileCard.title} sub={OVERVIEW.profileCard.sub}>
          <RadialChart hours={s6Hours} mean={mean} label={`S6 24-hour profile for 11/28, mean ${mean} µg/m³`} />
          <div className={styles.profileMeta}>
            {s6Check.valid && s6Check.aqiCategory ? <CategoryPill category={s6Check.aqiCategory} /> : <Pill tone="off">Not enough data</Pill>}
          </div>
          <SeriesLegend />
        </Card>
      </div>

      <div className={styles.twoCol}>
        <Card title={OVERVIEW.task.title} sub={OVERVIEW.task.sub}>
          <div className={styles.progressHead}>
            <span>{OVERVIEW.task.steps(completed)}</span>
            <span>{percent}%</span>
          </div>
          <div className={styles.progressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Runbook progress">
            <div className={styles.progressFill} style={{ width: `${percent}%` }} />
          </div>
          <ul className={styles.stepList}>
            {RUNBOOK_STEPS.slice(0, 5).map((step) => {
              const done = isStepDone(state, step.number);
              return (
                <li key={step.number} className={styles.stepRow}>
                  <span>
                    {step.number}. {step.module}
                  </span>
                  <Pill tone={done ? "ok" : "off"}>{done ? OVERVIEW.task.done : OVERVIEW.task.todo}</Pill>
                </li>
              );
            })}
          </ul>
          <a href="#/runbook" className={styles.link}>
            {OVERVIEW.task.link}
          </a>
        </Card>
        <Card title={OVERVIEW.sessions.title} sub={OVERVIEW.sessions.sub}>
          {OVERVIEW.sessions.rows.map((row) => (
            <div key={row.id} className={styles.sessionRow}>
              <div className={styles.sessionId}>
                <span>{row.id}</span>
                <Pill tone={row.tone}>{row.pill}</Pill>
              </div>
              <div>
                {row.text}
                {row.id === "S-0013" ? sharedSuffix : ""}
              </div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
