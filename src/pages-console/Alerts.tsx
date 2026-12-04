"use client";

import { useId, useState } from "react";
import { classify } from "@/lib/data/aqi";
import { REPORT_DAY, STATIONS, type StationCode } from "@/lib/data/readings";
import { formatMean, seriesCheckWith } from "@/lib/data/validator";
import { dispatch } from "@/lib/state/action-dispatcher";
import { usePageState } from "@/lib/state/hooks";
import { ALERTS_PAGE, PAGE_HEADS } from "@/story/copy";
import { stationLabel } from "@/story/stations";
import { Button, Card, CategoryPill, PageHead, uiStyles } from "@/ui/primitives";
import { ResultBlock } from "@/ui/ResultBlock";
import styles from "./pages.module.css";

export default function AlertsPage() {
  const state = usePageState();
  const head = PAGE_HEADS.alerts;
  const stationId = useId();
  const codeId = useId();
  const [station, setStation] = useState<StationCode>("S6");
  const [code, setCode] = useState("");

  const check = seriesCheckWith(state.seriesOverlay, REPORT_DAY, ALERTS_PAGE.previewStation);
  const mean = check.valid && check.dailyMean !== undefined ? check.dailyMean : null;
  const flagged = mean !== null && mean > 35.4;
  const result = state.pageResults.alerts;

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />
      <div className={styles.alertsGrid}>
        <Card title={ALERTS_PAGE.publishTitle}>
          <div className={styles.controls} style={{ flexDirection: "column", alignItems: "stretch" }}>
            <div className={uiStyles.field}>
              <label htmlFor={stationId}>{ALERTS_PAGE.stationLabel}</label>
              <select
                id={stationId}
                className={uiStyles.select}
                value={station}
                onChange={(e) => setStation(e.target.value as StationCode)}
              >
                {STATIONS.filter((s) => s.code !== "S7").map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} · {stationLabel(s)}
                  </option>
                ))}
              </select>
            </div>
            <div className={uiStyles.field}>
              <label htmlFor={codeId}>{ALERTS_PAGE.codeLabel}</label>
              <input
                id={codeId}
                className={uiStyles.input}
                type="text"
                placeholder={ALERTS_PAGE.codePlaceholder}
                value={code}
                autoComplete="off"
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className={styles.buttonRow}>
              <Button variant="primary" onClick={() => dispatch("publishAlert", { station, code: code.trim().toUpperCase() })}>
                {ALERTS_PAGE.publish}
              </Button>
            </div>
          </div>
          {result ? (
            <div className={styles.results}>
              <ResultBlock block={result} label="Publish result" />
            </div>
          ) : null}
        </Card>

        <Card title={ALERTS_PAGE.previewTitle} sub={ALERTS_PAGE.previewSub}>
          <div className={styles.phone} data-preview={ALERTS_PAGE.previewStation}>
            <div className={styles.phoneHead}>{ALERTS_PAGE.previewHeader}</div>
            {mean !== null ? (
              <>
                <div className={styles.phoneMean} data-preview-mean="">
                  {formatMean(check)}
                </div>
                <div>
                  <CategoryPill category={classify(mean)} />
                </div>
                <div className={styles.phoneUnit}>{ALERTS_PAGE.unit}</div>
              </>
            ) : (
              <div className={styles.phoneMean} style={{ fontSize: 22 }}>
                {ALERTS_PAGE.notEnough}
              </div>
            )}
            {flagged ? <div className={styles.phoneFlag}>{ALERTS_PAGE.flag}</div> : <div className={styles.phoneNoFlag}>{ALERTS_PAGE.noFlag}</div>}
          </div>
        </Card>
      </div>
    </>
  );
}
