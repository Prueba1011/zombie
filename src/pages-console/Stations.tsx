"use client";

import { useState } from "react";
import { INITIAL_LIVE_VALUES } from "@/lib/data/liveValues";
import { effectiveSeries, REPORT_DAY, STATIONS } from "@/lib/data/readings";
import { usePageState } from "@/lib/state/hooks";
import { PAGE_HEADS, STATIONS_PAGE } from "@/story/copy";
import { stationLabel } from "@/story/stations";
import { Sparkline } from "@/ui/charts/Sparkline";
import { CameraBelowSlot, CameraLiveSlot } from "@/ui/CameraSlot";
import { LiveMapView } from "@/ui/map/LiveMapLoader";
import { AqiTag, Card, PageHead, Pill, uiStyles } from "@/ui/primitives";
import styles from "./pages.module.css";

function ReferenceTile() {
  const [missing, setMissing] = useState(false);
  return (
    <div className={styles.tile}>
      <div className={styles.tileFrame}>
        {/* The reference frame is produced by the camera media pipeline; a missing file leaves the area empty. */}
        {!missing ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/cam/ref_day.gif" alt={STATIONS_PAGE.referenceAlt} onError={() => setMissing(true)} />
        ) : null}
      </div>
      <div className={styles.tileCaption}>
        <span>{STATIONS_PAGE.referenceCaption}</span>
        <span className={styles.tileCaptionStamp}>{STATIONS_PAGE.referenceStamp}</span>
      </div>
    </div>
  );
}

export default function StationsPage() {
  const state = usePageState();
  const head = PAGE_HEADS.stations;

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />

      <Card title={STATIONS_PAGE.cameraCard.title} sub={STATIONS_PAGE.cameraCard.sub}>
        <div className={styles.cameraTiles}>
          <ReferenceTile />
          <div className={styles.tile}>
            <CameraLiveSlot />
          </div>
        </div>
        <CameraBelowSlot />
      </Card>

      <Card title={STATIONS_PAGE.mapCard.title} sub={STATIONS_PAGE.mapCard.sub}>
        <LiveMapView liveValues={state.liveValues} parentInquiryStarted={state.parentInquiryStarted} size="stations" />
      </Card>

      <Card>
        <div className={uiStyles.tableWrap}>
          <table className={uiStyles.table}>
            <thead>
              <tr>
                {STATIONS_PAGE.headers.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STATIONS.map((station) => {
                const override = state.stationOverrides[station.code];
                const series = effectiveSeries(state.seriesOverlay, station.code, REPORT_DAY).map((h) => h.value);
                const isS7 = station.code === "S7";
                const statusText = override?.status?.text ?? station.statusText;
                const statusRed = override?.status?.red ?? false;
                const liveValue = isS7 ? null : state.liveValues[station.code as keyof typeof INITIAL_LIVE_VALUES];
                return (
                  <tr key={station.code} data-station={station.code}>
                    <td>
                      <strong>{station.code}</strong>
                    </td>
                    <td>{stationLabel(station)}</td>
                    <td>{station.installed}</td>
                    <td>
                      {statusRed ? (
                        <Pill tone="bad">{statusText}</Pill>
                      ) : (
                        <Pill tone={isS7 && !override?.status ? "off" : "ok"}>{statusText}</Pill>
                      )}
                    </td>
                    <td>
                      <Sparkline
                        values={series}
                        color={isS7 ? "#94a3b8" : "#06b6d4"}
                        label={`${station.code} profile for 11/28`}
                      />
                    </td>
                    <td data-live={station.code}>
                      {override?.liveValue ? (
                        override.liveValue.red ? (
                          <span className={uiStyles.red}>{override.liveValue.text}</span>
                        ) : (
                          override.liveValue.text
                        )
                      ) : station.code === "S6" && state.parentInquiryStarted ? (
                        <Pill tone="warn">{STATIONS_PAGE.underReview}</Pill>
                      ) : liveValue === null ? (
                        <span className={uiStyles.aqiEmpty}>—</span>
                      ) : (
                        <AqiTag value={liveValue} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
