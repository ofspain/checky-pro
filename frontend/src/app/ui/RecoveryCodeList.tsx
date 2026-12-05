import { forwardRef } from 'react';

/**
 * The recovery codes, as a real list: a `<ul aria-label>` with one `<li>` per code.
 *
 * **IT IS A LIST BECAUSE TEN `<p>` ELEMENTS ARE NOT ONE**, and that is an L11 claim rather than a
 * preference. `Text` renders a `<p>`, so rendering the codes through it would announce ten unrelated
 * paragraphs: a visitor who cannot see the screen would have no way to know how many codes there are, which
 * one they are on, or when the set ends. A `<ul>` announces "list, N items" and numbers each one. This is
 * the SIXTEENTH primitive and the first whose justification is what a screen reader says rather than what
 * the layer's rule forbids.
 *
 * **`<ul>`, NOT `<ol>`.** The codes arrive in an array, but the order carries no meaning - each one is
 * independently valid and single-use, and none is first in any sense the visitor can act on. An ordered list
 * would assert a ranking the server does not have.
 *
 * **`font-mono` IS A CORRECTNESS REQUIREMENT, NOT A STYLE.** A recovery code is base64url
 * (`MfaService.generateRawRecoveryCode` encodes 32 `SecureRandom` bytes with
 * `Base64.getUrlEncoder().withoutPadding()`), so it can contain `l`, `I`, `1`, `0` and `O`. In a
 * proportional face those are indistinguishable. A visitor transcribing a code onto paper - which is the
 * whole point of showing it - would have no way to tell which character they got wrong, and the failure
 * arrives months later when they are locked out and cannot ask for the code again. The same reasoning
 * `QrSymbol` uses for pinning `bg-white text-black` against the theme: the thing has a job, and the job
 * constrains the appearance.
 *
 * **`break-all` FOR THE SAME KIND OF REASON.** Each code is 43 characters with no spaces, and normal
 * word-breaking does not break an unbroken token - so without this the list overflows a phone viewport
 * horizontally, which no desktop layout would ever reveal.
 *
 * **IT CARRIES NO COUNT, NO INDEX AND NO GRID.** `contracts/api/auth.yaml`'s `RecoveryCodesResponse` is an
 * array of string with **no `minItems` and no `maxItems`** - ten is `MfaService:38`'s current constant, not
 * a promise - so a layout sized for ten, or a visible `1.` to `10.`, would be this component asserting
 * something the contract does not. It renders what it is given.
 *
 * `aria-describedby` is for the screen's one-time warning. A RELATIONSHIP THE SCREEN OWNS, exactly as on
 * `TotpCodeField`: the screen holds the state that decides whether the warning is rendered and the catalogue
 * key that supplies its words, so it is the only party that can know the id. It matters more here than
 * anywhere else in the bundle, because a visitor reaching this list by rotor or landmark would otherwise
 * have skipped the only sentence telling them these codes are shown once.
 *
 * `label` is a `string`, not a `ReactNode`, because it becomes `aria-label` - which cannot carry formatting.
 * `QrSymbol` takes its accessible name the same way and for the same reason.
 */
export const RecoveryCodeList = forwardRef<HTMLUListElement, {
  codes: readonly string[];
  label: string;
  'aria-describedby'?: string;
}>(function RecoveryCodeList({ codes, label, 'aria-describedby': describedBy }, ref) {
  return (
    <ul
      ref={ref}
      aria-label={label}
      aria-describedby={describedBy}
      className="mb-4 flex flex-col gap-1 text-step-0 text-text"
    >
      {/* KEYED BY THE CODE, not the index: each is 32 bytes of `SecureRandom`, so a stable key means a
          re-render cannot reorder or reuse a row. An index key would make two renders of different sets
          share DOM nodes. */}
      {codes.map((code) => (
        <li key={code} className="break-all font-mono">{code}</li>
      ))}
    </ul>
  );
});
