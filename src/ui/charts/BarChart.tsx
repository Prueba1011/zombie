import { useId } from "react";
import { AQI_BANDS, bandOf, NAAQS_24H } from "@/lib/data/aqi";
import type { EffectiveHour } from "@/lib/data/readings";
import styles from "./charts.module.css";

const WIDTH = 720;
const HEIGHT = 260;
const LEFT = 38;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 26;
const Y_MAX = 70;
const GRID = [0, 20, 35, 50, 70];

function yOf(value: number): number {
  const clamped = Math.max(0, Math.min(value, Y_MAX));
  return TOP + (1 - clamped / Y_MAX) * (HEIGHT - TOP - BOTTOM);
}

/**
 * Hourly PM2.5 bars on a 0 to 70 axis. Bars are colored by AQI band; S7-channel hours carry a
 * violet hatch, held hours a gray hatch, and purged hours a dashed red outline at their old height.
 */
export function BarChart({ hours, label }: { hours: EffectiveHour[]; label: string }) {
  const uid = useId().replace(/:/g, "");
  const plotW = WIDTH - LEFT - RIGHT;
  const slot = plotW / 24;
  const barW = slot * 0.7;
  const baseY = yOf(0);

  // AQI bands at 7% opacity, clipped to the axis.
  let lower = 0;
  const bands = AQI_BANDS.map((band) => {
    const upper = Math.min(band.upperBound, Y_MAX);
    const rect = lower < Y_MAX ? { band, y1: yOf(upper), y2: yOf(lower) } : null;
    lower = band.upperBound;
    return rect;
  }).filter((r): r is NonNullable<typeof r> => r !== null && r.y2 > r.y1);

  const trend = hours
    .filter((h) => h.value !== null)
    .map((h) => `${LEFT + slot * h.hour + slot / 2},${yOf(h.value as number)}`)
    .join(" ");

  return (
    <svg className={styles.chart} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
      <defs>
        <pattern id={`${uid}-violet`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#ede9fe" />
          <rect width="3" height="6" fill="#7c3aed" />
        </pattern>
        <pattern id={`${uid}-gray`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#f1f5f9" />
          <rect width="3" height="6" fill="#94a3b8" />
        </pattern>
      </defs>

      {bands.map(({ band, y1, y2 }) => (
        <rect key={band.key} x={LEFT} y={y1} width={plotW} height={y2 - y1} fill={band.color} fillOpacity={0.07} />
      ))}

      {GRID.map((g) => (
        <g key={g}>
          <line className={styles.gridLine} x1={LEFT} x2={WIDTH - RIGHT} y1={yOf(g)} y2={yOf(g)} />
          <text className={styles.axisLabel} x={LEFT - 6} y={yOf(g) + 3.5} textAnchor="end">
            {g}
          </text>
        </g>
      ))}

      {hours.map((h) => {
        const x = LEFT + slot * h.hour + (slot - barW) / 2;
        const key = `bar-${h.hour}`;
        if (h.status === "purged" && h.originalValue !== null) {
          const y = yOf(h.originalValue);
          return (
            <rect key={key} className={styles.purgedOutline} x={x} y={y} width={barW} height={baseY - y} rx={2} data-hour={h.hour} data-status="purged">
              <title>purged</title>
            </rect>
          );
        }
        if (h.value === null && h.status !== "held") return null;
        const shown = h.value ?? h.originalValue;
        if (shown === null) return null;
        const y = yOf(shown);
        const band = bandOf(shown);
        const fill = h.status === "s7" ? `url(#${uid}-violet)` : h.status === "held" ? `url(#${uid}-gray)` : band.color;
        return (
          <rect
            key={key}
            className={styles.bar}
            style={{ animationDelay: `calc(${h.hour * 18}ms * var(--motion-scale))` }}
            x={x}
            y={y}
            width={barW}
            height={baseY - y}
            rx={2}
            fill={fill}
            stroke={h.status === "s7" ? "#7c3aed" : h.status === "held" ? "#64748b" : "none"}
            strokeWidth={h.status ? 1 : 0}
            data-hour={h.hour}
            data-value={shown}
            data-status={h.status ?? ""}
            data-aqi-category={band.category}
            data-aqi-color={band.color}
          >
            <title>{`${String(h.hour).padStart(2, "0")}:00 · ${shown} µg/m³ · ${band.category}`}</title>
          </rect>
        );
      })}

      {trend ? <polyline className={styles.trend} points={trend} /> : null}

      <line className={styles.naaqsLine} x1={LEFT} x2={WIDTH - RIGHT} y1={yOf(NAAQS_24H)} y2={yOf(NAAQS_24H)} />
      <text className={styles.naaqsLabel} x={WIDTH - RIGHT - 4} y={yOf(NAAQS_24H) - 4} textAnchor="end">
        NAAQS 35
      </text>

      {hours
        .filter((h) => h.hour % 3 === 0)
        .map((h) => (
          <text key={`x-${h.hour}`} className={styles.axisLabel} x={LEFT + slot * h.hour + slot / 2} y={HEIGHT - 8} textAnchor="middle">
            {String(h.hour).padStart(2, "0")}
          </text>
        ))}
    </svg>
  );
}
