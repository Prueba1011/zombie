const W = 96;
const H = 26;
const V_MAX = 70;

/** A small line of the present values. Gaps in the data break the line. */
export function Sparkline({ values, color, label }: { values: Array<number | null>; color: string; label: string }) {
  const step = W / 23;
  const segments: string[] = [];
  let current: string[] = [];
  values.forEach((value, hour) => {
    if (value === null) {
      if (current.length > 1) segments.push(current.join(" "));
      current = [];
      return;
    }
    const y = H - 3 - (Math.min(value, V_MAX) / V_MAX) * (H - 6);
    current.push(`${(hour * step).toFixed(1)},${y.toFixed(1)}`);
  });
  if (current.length > 1) segments.push(current.join(" "));
  const dots = values
    .map((value, hour) => ({ value, hour }))
    .filter((p): p is { value: number; hour: number } => p.value !== null);
  const lonely = dots.length === 1 ? dots[0] : null;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} data-sparkline-color={color}>
      {segments.map((points, i) => (
        <polyline key={i} points={points} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {lonely ? <circle cx={lonely.hour * step} cy={H - 3 - (Math.min(lonely.value, V_MAX) / V_MAX) * (H - 6)} r={2.2} fill={color} /> : null}
    </svg>
  );
}
