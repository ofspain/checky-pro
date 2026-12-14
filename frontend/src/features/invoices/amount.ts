/**
 * T98 D5 - L7 and `agents.md:70-72` (LOCKED): every display scales a token base unit by its decimals, with string
 * shifting, and never through `Number`. Showing the raw base unit as a human amount is a defect.
 *
 * `amount` is a run of decimal digits (the reader checks it, T98 D6); `decimals` is the token's, 0-255. Only string
 * operations touch the amount: a JS `Number` loses digits past 2^53, and a 30-digit amount at 18 decimals is real.
 * The result has no leading zeros (`0` before a point), no trailing fractional zeros, and no point when the fraction
 * is empty: `"1500000"`/6 is `1.5`, `"1000000"`/6 is `1`, `"1"`/6 is `0.000001`, `"42"`/0 is `42`.
 */
export function scaleBaseUnits(amount: string, decimals: number): string {
  const digits = amount.replace(/^0+/, '');
  if (decimals === 0) return digits === '' ? '0' : digits;
  const padded = digits.padStart(decimals + 1, '0');
  const whole = padded.slice(0, padded.length - decimals);
  const fraction = padded.slice(padded.length - decimals).replace(/0+$/, '');
  return fraction === '' ? whole : `${whole}.${fraction}`;
}
