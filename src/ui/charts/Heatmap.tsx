import { bandOf } from "@/lib/data/aqi";
import styles from "./charts.module.css";

const LEFT = 34;
const TOP = 18;
const CELL_W = 28;
const CELL_H = 26;

/** One row per station, 24 cells per row, colored by AQI band. A cell with no value stays empty. */
export function Heatmap({ rows, label }: { rows: Array<{ station: string; values: Array<number | null> }>; label: string }) {
  const width = LEFT + 24 * CELL_W + 4;
  const height = TOP + rows.length * CELL_H + 4;
  return (
    <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {Array.from({ length: 24 }, (_, hour) =>
        hour % 3 === 0 ? (
          <text key={hour} className={styles.axisLabel} x={LEFT + hour * CELL_W + CELL_W / 2} y={12} textAnchor="middle">
            {String(hour).padStart(2, "0")}
          </text>
        ) : null,
      )}
      {rows.map((row, r) => (
        <g key={row.station}>
          <text className={styles.axisLabel} x={LEFT - 6} y={TOP + r * CELL_H + CELL_H / 2 + 3.5} textAnchor="end">
            {row.station}
          </text>
          {row.values.map((value, hour) => {
            const x = LEFT + hour * CELL_W;
            const y = TOP + r * CELL_H;
            if (value === null) {
              return (
                <rect key={hour} className={styles.heatEmpty} x={x} y={y} width={CELL_W} height={CELL_H} rx={3} data-empty="true" data-station={row.station} data-hour={hour} />
              );
            }
            const band = bandOf(value);
            return (
              <rect
                key={hour}
                className={styles.heatCell}
                x={x}
                y={y}
                width={CELL_W}
                height={CELL_H}
                rx={3}
                fill={band.color}
                data-station={row.station}
                data-hour={hour}
                data-value={value}
                data-aqi-category={band.category}
                data-aqi-color={band.color}
              >
                <title>{`${row.station} ${String(hour).padStart(2, "0")}:00 · ${value} µg/m³ · ${band.category}`}</title>
              </rect>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
