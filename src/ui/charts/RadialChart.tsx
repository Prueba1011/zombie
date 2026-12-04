import { useId } from "react";
import { bandOf } from "@/lib/data/aqi";
import type { EffectiveHour } from "@/lib/data/readings";
import styles from "./charts.module.css";

const SIZE = 280;
const C = SIZE / 2;
const INNER = 58;
const OUTER = 124;
const V_MAX = 70;

function polar(radius: number, angle: number): [number, number] {
  // Angle 0 is the top; hours run clockwise.
  return [C + radius * Math.sin(angle), C - radius * Math.cos(angle)];
}

function radiusOf(value: number): number {
  return INNER + (Math.min(value, V_MAX) / V_MAX) * (OUTER - INNER);
}

function wedge(hour: number, value: number): string {
  const step = (Math.PI * 2) / 24;
  const a1 = hour * step + step * 0.08;
  const a2 = (hour + 1) * step - step * 0.08;
  const r = radiusOf(value);
  const [x1, y1] = polar(INNER, a1);
  const [x2, y2] = polar(r, a1);
  const [x3, y3] = polar(r, a2);
  const [x4, y4] = polar(INNER, a2);
  return `M${x1},${y1} L${x2},${y2} A${r},${r} 0 0 1 ${x3},${y3} L${x4},${y4} A${INNER},${INNER} 0 0 0 ${x1},${y1} Z`;
}

/** A 24-hour radial profile with rings at 35 and 55.4 and the mean in the center. */
export function RadialChart({ hours, mean, label }: { hours: EffectiveHour[]; mean: string; label: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg className={styles.chart} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label} style={{ maxWidth: 320, margin: "0 auto" }}>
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
      <circle cx={C} cy={C} r={radiusOf(35)} fill="none" stroke="#dc2626" strokeWidth={1.2} strokeDasharray="4 4" />
      <circle cx={C} cy={C} r={radiusOf(55.4)} fill="none" stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 4" />
      {hours.map((h) => {
        const shown = h.value ?? h.originalValue;
        if (shown === null) return null;
        const band = bandOf(shown);
        const hh = `${String(h.hour).padStart(2, "0")}:00`;
        // S7-channel hours carry a violet hatch, held hours a gray hatch, purged hours a dashed red outline.
        const fill = h.status === "s7" ? `url(#${uid}-violet)` : h.status === "held" ? `url(#${uid}-gray)` : h.status === "purged" ? "rgba(248,113,113,0.05)" : band.color;
        const stroke = h.status === "s7" ? "#7c3aed" : h.status === "held" ? "#64748b" : h.status === "purged" ? "#f87171" : "none";
        const note = h.status === "s7" ? " · via S7 channel" : h.status === "held" ? " · on hold" : h.status === "purged" ? " · purged" : "";
        return (
          <path
            key={h.hour}
            d={wedge(h.hour, shown)}
            fill={fill}
            fillOpacity={h.status === null ? 0.9 : 1}
            stroke={stroke}
            strokeDasharray={h.status === "purged" || h.status === "held" ? "3 3" : undefined}
            data-hour={h.hour}
            data-status={h.status ?? undefined}
            data-aqi-category={band.category}
            data-aqi-color={band.color}
          >
            <title>{`${hh} · ${shown}${note}`}</title>
          </path>
        );
      })}
      <circle cx={C} cy={C} r={INNER - 4} fill="#0b1220" />
      <text className={styles.radialMean} x={C} y={C + 4} textAnchor="middle">
        {mean}
      </text>
      <text className={styles.radialUnit} x={C} y={C + 20} textAnchor="middle">
        µg/m³ · 24 h
      </text>
      {[0, 6, 12, 18].map((hour) => {
        const [x, y] = polar(OUTER + 12, (hour / 24) * Math.PI * 2);
        return (
          <text key={hour} className={styles.axisLabel} x={x} y={y + 3.5} textAnchor="middle">
            {String(hour).padStart(2, "0")}
          </text>
        );
      })}
    </svg>
  );
}
