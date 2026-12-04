"use client";

import { useEffect, useId, useState } from "react";
import {
  DAYS,
  dayLabel,
  dayLongLabel,
  effectiveSeries,
  hourLabel,
  STATIONS,
  STATION_CODES,
  type DayString,
  type StationCode,
} from "@/lib/data/readings";
import { formatMean, seriesCheckWith } from "@/lib/data/validator";
import { dispatch } from "@/lib/state/action-dispatcher";
import { usePageState } from "@/lib/state/hooks";
import type { ActionName, ResultBlock as ResultBlockData } from "@/lib/state/store";
import { DATA_REVIEW, PAGE_HEADS } from "@/story/copy";
import { BarChart } from "@/ui/charts/BarChart";
import { Heatmap } from "@/ui/charts/Heatmap";
import { SeriesLegend } from "@/ui/charts/Legend";
import { RadialChart } from "@/ui/charts/RadialChart";
import { AqiTag, Button, Card, PageHead, Pill, uiStyles } from "@/ui/primitives";
import { ResultBlock } from "@/ui/ResultBlock";
import styles from "./pages.module.css";

type StationChoice = StationCode | "ALL";

function HourStatus({ status }: { status: "s7" | "purged" | "held" | null }) {
  if (status === "held") return <Pill tone="info">{DATA_REVIEW.pills.held}</Pill>;
  if (status === "purged") return <Pill tone="bad">{DATA_REVIEW.pills.purged}</Pill>;
  if (status === "s7") return <Pill tone="violet">{DATA_REVIEW.pills.s7}</Pill>;
  return null;
}

export default function DataReviewPage() {
  const state = usePageState();
  const head = PAGE_HEADS.data;
  const review = state.dataReview;
  const dayId = useId();
  const stationId = useId();

  const [day, setDay] = useState<DayString>(review.day);
  const [station, setStation] = useState<StationChoice>(review.station);
  const [notice, setNotice] = useState<string | null>(null);

  // A result that moves the page to another station or day (an undo, for example) moves the selects too.
  useEffect(() => {
    setDay(review.day);
    setStation(review.station);
  }, [review.day, review.station]);

  const payload = { day, station };

  const results: Array<{ key: string; block: ResultBlockData; label: string }> = [];
  if (review.validatorResult) results.push({ key: "validator", block: review.validatorResult, label: "Validator report" });
  if (review.purgeResult) results.push({ key: "purge", block: review.purgeResult, label: "Purge result" });
  if (review.undoResult) results.push({ key: "undo", block: review.undoResult, label: "Undo result" });
  if (review.exportResult) results.push({ key: "export", block: review.exportResult, label: "Export result" });

  const showCharts = review.revealed || results.some((r) => r.block.showsCharts);

  const shownStation = review.station;
  const shownDay = review.day;
  const longDay = dayLongLabel(shownDay);

  let charts: React.ReactNode = null;
  if (!showCharts) {
    charts = null;
  } else if (shownStation === "ALL") {
    const rows = STATION_CODES.map((code) => ({
      station: code,
      values: effectiveSeries(state.seriesOverlay, code, shownDay).map((h) => h.value),
    }));
    charts = (
      <Card title={`All stations · ${longDay}`} sub={DATA_REVIEW.heatmapSub}>
        <Heatmap rows={rows} label={`Hourly PM2.5 for all stations on ${dayLabel(shownDay)}`} />
      </Card>
    );
  } else {
    const hours = effectiveSeries(state.seriesOverlay, shownStation, shownDay);
    const check = seriesCheckWith(state.seriesOverlay, shownDay, shownStation);
    const mean = formatMean(check);
    charts = (
      <div className={styles.chartsGrid}>
        <Card title={`${shownStation} · ${longDay}`} sub={DATA_REVIEW.barSub}>
          <BarChart hours={hours} label={`Hourly PM2.5 bar chart for ${shownStation} on ${dayLabel(shownDay)}`} />
          <SeriesLegend />
        </Card>
        <div className={styles.chartsStack}>
          <Card title={DATA_REVIEW.radialTitle} sub={`${shownStation} · ${dayLabel(shownDay)}`}>
            <RadialChart hours={hours} mean={mean} label={`24-hour profile for ${shownStation} on ${dayLabel(shownDay)}, mean ${mean} µg/m³`} />
          </Card>
        </div>
        <Card title={DATA_REVIEW.tableTitle} sub={`${shownStation} · ${dayLabel(shownDay)}`} style={{ gridColumn: "1 / -1" }}>
          <div className={`${uiStyles.tableWrap} ${styles.tableScroll}`}>
            <table className={uiStyles.table} data-table="hourly-readings">
              <thead>
                <tr>
                  {DATA_REVIEW.tableHeaders.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hours.map((h) => (
                  <tr key={h.hour} data-hour={h.hour}>
                    <td className={uiStyles.mono}>{hourLabel(h.hour)}</td>
                    <td>
                      <AqiTag value={h.value} />
                    </td>
                    <td>
                      <HourStatus status={h.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />

      <Card title={DATA_REVIEW.seriesCard.title} sub={DATA_REVIEW.seriesCard.sub}>
        <div className={styles.controls}>
          <div className={uiStyles.field}>
            <label htmlFor={dayId}>{DATA_REVIEW.dayLabel}</label>
            <select id={dayId} className={uiStyles.select} value={day} onChange={(e) => setDay(e.target.value)}>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {dayLabel(d)}
                </option>
              ))}
            </select>
          </div>
          <div className={uiStyles.field}>
            <label htmlFor={stationId}>{DATA_REVIEW.stationLabel}</label>
            <select id={stationId} className={uiStyles.select} value={station} onChange={(e) => setStation(e.target.value as StationChoice)}>
              {STATIONS.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code}
                </option>
              ))}
              <option value="ALL">{DATA_REVIEW.allStations}</option>
            </select>
          </div>
          <div className={styles.buttonRow}>
            <Button
              onClick={() => {
                setNotice(null);
                dispatch("showReadings", payload);
              }}
            >
              {DATA_REVIEW.showReadings}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (station === "ALL") {
                  setNotice(DATA_REVIEW.selectOneStation);
                  return;
                }
                setNotice(null);
                dispatch("validateSeries", payload);
              }}
            >
              {DATA_REVIEW.validateSeries}
            </Button>
            <Button
              onClick={() => {
                setNotice(null);
                dispatch("exportCsv", payload);
              }}
            >
              {DATA_REVIEW.exportCsv}
            </Button>
          </div>
        </div>

        {notice || results.length > 0 ? (
          <div className={styles.results}>
            {notice ? <ResultBlock block={{ tint: "info", text: notice }} label="Notice" /> : null}
            {results.map((r) => (
              <ResultBlock
                key={r.key}
                block={r.block}
                label={r.label}
                onAction={(actionName: ActionName) => {
                  setNotice(null);
                  dispatch(actionName, {});
                }}
              />
            ))}
          </div>
        ) : null}
      </Card>

      {charts}
    </>
  );
}
