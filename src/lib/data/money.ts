/** "$750", "$4,800", "$14,250": dollar sign, comma thousands, no cents. */
export function formatMoney(amountDollars: number): string {
  const whole = Math.max(0, Math.round(amountDollars));
  return `$${whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

/** Inverse of `formatMoney`. Returns NaN when the text holds no digits. */
export function parseMoney(text: string): number {
  const digits = text.replace(/[$,\s]/g, "");
  if (!/^\d+$/.test(digits)) return Number.NaN;
  return Number.parseInt(digits, 10);
}
