import { forwardRef, useId, type ReactNode } from 'react';

/**
 * The TOTP code field: a labelled `<input type="text" inputMode="numeric" autoComplete="one-time-code">`.
 *
 * **THE THIRD FIELD FILE, AND `index.ts` PREDICTED THE OCCASION TWICE.** Its header said the first screen
 * needing a new primitive would be "MFA enrollment, R11-R13"; T66 was that screen and needed `QrSymbol`.
 * This is the same screen needing a second one, and this time it IS a form field - the one item on the
 * seven-component list that paragraph says a headless library is not needed for, because its accessibility
 * is a `<label for>` and an `id` rather than focus choreography and ARIA bookkeeping.
 *
 * **IT IS A THIRD FILE RATHER THAN A `type` PROP ON A SHARED ONE**, for the reason `PasswordField.tsx:15-20`
 * gives for itself: the input's nature is this primitive's contract, and a `type` prop would hand that
 * decision back to every consumer, which is rule 2's exact prohibition.
 *
 * **`type="text"`, NOT `type="number"`.** A TOTP code is a fixed-width DIGIT STRING, not a quantity. A
 * number input strips leading zeros - `012345` becomes `12345`, a different code - adds spinner controls
 * nobody wants on a one-time code, and reports `valueAsNumber` semantics for something that is never
 * arithmetic. `inputMode="numeric"` asks a phone keyboard for digits while leaving the value a string.
 *
 * **NO `maxLength`, NO `pattern`, NO DIGITS-ONLY FILTER, AND THAT IS A CONTRACT CLAIM RATHER THAN A STYLE
 * ONE.** `contracts/api/auth.yaml`'s `TotpCodeRequest` bounds `code` at `maxLength: 20` with **no
 * `minLength` and no `pattern`** - the contract never says a TOTP code is six digits, so neither may this
 * field. `maxLength={6}` would silently truncate anything longer, making the contract's own bound
 * unreachable from the UI, and a digits-only filter in `onChange` would discard characters the visitor
 * typed before any handler could see them. The server holds the secret and the clock and is the sole
 * authority on whether a code is live; this field's job is to carry what was typed, verbatim.
 * `screensRenderThroughDesignSystemPrimitivesOnly`'s "gives NO primitive a length cap of its own" case
 * enforces the first half of that tree-wide, and it reaches this file the moment it joins `PRIMITIVES`.
 *
 * `onChange` hands back the STRING, like its two siblings: a primitive passing the `ChangeEvent` through
 * would make every screen reach into `event.target`, which is the element this layer exists to keep out of
 * screens.
 *
 * `label` is a `ReactNode` the screen passes from the catalogue - rule 3 forbids a primitive from CARRYING
 * copy, not from rendering it.
 */
export const TotpCodeField = forwardRef<HTMLInputElement, {
  label: ReactNode;
  value: string;
  onChange: (next: string) => void;
  /**
   * The advisory state, computed by the screen, exactly as on `PasswordField` and for the same reason: it
   * is a STATE, not a contract attribute. The screen owns the status that decides whether the last confirm
   * was rejected; this marks the field and blocks nothing.
   */
  'aria-invalid'?: boolean;
  /**
   * The id of the element explaining the field - here, the one failure line the screen renders. A
   * RELATIONSHIP THE SCREEN OWNS: it holds the state that decides whether a message exists and the
   * catalogue key that supplies its words, so it is the only party that can know the id. Left undefined the
   * attribute is absent rather than empty, because `aria-describedby=""` points at nothing and some
   * assistive technology announces the emptiness.
   */
  'aria-describedby'?: string;
}>(function TotpCodeField(
  { label, value, onChange, 'aria-invalid': ariaInvalid, 'aria-describedby': describedBy }, ref,
) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="text-step-0 font-medium text-text">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={ariaInvalid}
        aria-describedby={describedBy}
        className="mb-2 rounded-md border border-muted bg-surface px-3 py-2 text-step-0 text-text outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
      />
    </>
  );
});
