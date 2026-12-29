/**
 * Shows a number with a fixed count of decimals. A result that rounds to zero
 * has no minus sign, so a value does not flicker between "0.00" and "-0.00".
 */
export function formatNumber(value: number, decimals: number): string {
  const text = value.toFixed(decimals);
  return Number(text) === 0 ? (0).toFixed(decimals) : text;
}
