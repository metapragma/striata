/**
 * Shows a number with a fixed count of decimals. A result that rounds to zero
 * has no minus sign, so a value does not flicker between "0.00" and "-0.00".
 */
export function formatNumber(value: number, decimals: number): string {
  const text = value.toFixed(decimals);
  return Number(text) === 0 ? (0).toFixed(decimals) : text;
}

/** The length of a scene in words, for example "1 min 23 s". */
export function formatLength(seconds: number): string {
  const whole = Math.round(seconds);
  const [minutes, rest] = [Math.floor(whole / 60), whole % 60];
  return [minutes > 0 ? `${minutes} min` : "", rest > 0 || minutes === 0 ? `${rest} s` : ""]
    .filter((part) => part !== "")
    .join(" ");
}
