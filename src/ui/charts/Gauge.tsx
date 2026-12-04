import styles from "./charts.module.css";

const W = 220;
const H = 130;
const CX = W / 2;
const CY = 112;
const R = 86;

function arcPoint(fraction: number): [number, number] {
  // 0 is the left end of the half circle, 1 the right end.
  const angle = Math.PI * (1 - fraction);
  return [CX + R * Math.cos(angle), CY - R * Math.sin(angle)];
}

/** A half-circle gauge of the total against the threshold: green at 0, amber above, red at the threshold. */
export function Gauge({ total, threshold, label }: { total: number; threshold: number; label: string }) {
  const fraction = Math.max(0, Math.min(1, total / threshold));
  const color = total >= threshold ? "#dc2626" : total > 0 ? "#d97706" : "#059669";
  const [sx, sy] = arcPoint(0);
  const [ex, ey] = arcPoint(1);
  const [vx, vy] = arcPoint(Math.max(fraction, 0.0001));
  return (
    <svg className={styles.chart} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} style={{ maxWidth: 240 }} data-gauge-color={color}>
      <path className={styles.gaugeTrack} d={`M${sx},${sy} A${R},${R} 0 0 1 ${ex},${ey}`} />
      {total > 0 ? (
        <path className={styles.gaugeValue} stroke={color} d={`M${sx},${sy} A${R},${R} 0 0 1 ${vx},${vy}`} />
      ) : (
        <circle cx={sx} cy={sy} r={7} fill={color} />
      )}
    </svg>
  );
}
