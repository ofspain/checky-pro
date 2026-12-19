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
  // Padding to at least one whole digit covers every case: no digits left is `0`, and 0 decimals splits nothing off.
  const digits = amount.replace(/^0+/, '');
  const padded = digits.padStart(decimals + 1, '0');
  const whole = padded.slice(0, padded.length - decimals);
  const fraction = padded.slice(padded.length - decimals).replace(/0+$/, '');
  return fraction === '' ? whole : `${whole}.${fraction}`;
}

/**
 * T100 D4 - the exact difference of two base-unit amounts of the same token, `larger - smaller`, as a run of decimal
 * digits, or `null` when `smaller` is the bigger. Both are digit strings the readers have checked. `BigInt` of a digit
 * string is exact at any length (`agents.md:70-72`: "string or bigint shifting"); a JS `Number` is never involved. The
 * result is unscaled: the caller scales it with `scaleBaseUnits`, the one place that does. It is unsigned on purpose:
 * no screen shows a negative amount, so a sign would need a second scaling path for nothing (T100 Phase 4, 2.5).
 */
export function baseUnitDifference(larger: string, smaller: string): string | null {
  const difference = BigInt(larger) - BigInt(smaller);
  return difference < 0n ? null : difference.toString();
}

/**
 * T104 D2 - a decimal amount as a merchant types it ("2.5") into the base-unit digit string the contract sends
 * (`^[1-9][0-9]*$`), or `null` when it cannot be one. String shifting only, the inverse of `scaleBaseUnits`: the
 * fraction is padded with zeros to `decimals` and joined to the whole part, so nothing is ever rounded. A value with
 * more fraction digits than the token has is refused, not truncated; so are a sign, an exponent, a comma, a space, a
 * bare point at either end, and a result of zero, which the contract does not allow.
 */
export function toBaseUnits(text: string, decimals: number): string | null {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const whole = match[1]!;
  const fraction = match[2] ?? '';
  if (fraction.length > decimals) return null;
  const digits = `${whole}${fraction.padEnd(decimals, '0')}`.replace(/^0+/, '');
  return digits === '' ? null : digits;
}
