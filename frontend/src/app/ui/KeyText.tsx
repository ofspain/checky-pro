import { forwardRef } from 'react';

/**
 * One secret token, shown once, in a face where every character can be told apart. The nineteenth
 * primitive, added by task 75 for the API key R24 shows "exactly once".
 *
 * **`font-mono` IS A CORRECTNESS REQUIREMENT, MEASURED.** Twenty keys minted on the local stack
 * (2026-12-12, T75 frozen brief §0) are `ck_live_` + 24 + `.` + a 32-character base62 secret, and `l`, `I`,
 * `1`, `0` and `O` all occur. In a proportional face those pairs are indistinguishable, and a key copied
 * by hand with one wrong character fails with no way to fetch it again: the server keeps only a hash.
 * `RecoveryCodeList` argues the same for base64url codes.
 *
 * **`break-all`, ALSO MEASURED.** 65 characters with no `-`, `_` or space contain no break opportunity, so
 * without it the key overflows a phone viewport horizontally.
 *
 * **NO `role` AND NO `aria-label`.** Phase 3 proposed `role="img"` with a label. That makes the children
 * presentational and lets the label REPLACE them, so a screen-reader visitor would hear "API key" and could
 * never read the key, on the one render it is ever available (T75 frozen §1 #4). The key is plain text in a
 * `<p>`, described by the screen's warning.
 *
 * `children` is a `string`, not a `ReactNode`: this renders a token, never markup around one.
 */
export const KeyText = forwardRef<HTMLParagraphElement, {
  children: string;
  'aria-describedby'?: string;
}>(function KeyText({ children, 'aria-describedby': describedBy }, ref) {
  return (
    <p ref={ref} aria-describedby={describedBy} className="mb-4 break-all font-mono text-step-0 text-text">
      {children}
    </p>
  );
});
