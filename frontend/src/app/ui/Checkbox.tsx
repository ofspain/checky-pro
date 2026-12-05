import { forwardRef, useId, type ReactNode } from 'react';

/**
 * A single checkbox and its label: the only control in this bundle whose value is a STATE rather than a
 * string, and the seventeenth primitive.
 *
 * **T70 IS WHAT REQUIRED IT, AND R11's LAST CLAUSE IS WHY NOTHING ELSE WOULD DO.** The requirement is to
 * show the recovery codes "with an explicit acknowledgement" - and *explicit* is the word that rules out
 * every cheaper option. A button marked "I have saved these" is an ACTION: it fires once, reports nothing
 * afterwards, and cannot be withdrawn. A checkbox is a STATE the visitor can see, read back and change
 * their mind about, which is what an acknowledgement is: not a thing you did, a thing that is true. The
 * difference is visible the moment the visitor unticks it and the way onward disappears again.
 *
 * **THE INPUT IS NESTED INSIDE THE LABEL, WHICH NO OTHER FIELD IN THIS LAYER DOES.** `EmailField`,
 * `PasswordField` and `TotpCodeField` render a fragment - `<label>` then `<input>` - because a text field's
 * label belongs ABOVE its control and the screen's column layout puts it there for free. A checkbox's label
 * belongs BESIDE its box, and a fragment in a flex column would have stacked a 24px square above a sentence.
 * The alternatives were a wrapper `<div>`, which would make this the first primitive to render THREE
 * elements and would spend the design-system suite's sized exception on a layout detail, or this: the label
 * IS the row. `htmlFor`/`id` is kept anyway, so the association is explicit as well as structural - the
 * nesting is a layout decision and should not be load-bearing for a screen reader.
 *
 * **`h-6 w-6` IS A CORRECTNESS CLAIM, NOT A STYLE ONE**, in the same family as `RecoveryCodeList`'s
 * `font-mono` and `QrSymbol`'s pinned `bg-white`. A checkbox's default rendering is about thirteen pixels
 * square; WCAG 2.2's Target Size (Minimum) asks for twenty-four, and this control is the one thing standing
 * between a visitor and the only screen in the product that shows a secret once. `shrink-0` is the other
 * half: in a flex row a long label would otherwise squeeze the box, and the squeeze is invisible until the
 * label is translated into a longer language.
 *
 * `accent-accent` colours the checked state from the theme rather than leaving the platform's blue, which is
 * the one place this control can say it belongs to this product.
 *
 * **`onChange` HANDS BACK A BOOLEAN**, where the three text fields hand back a string, and for the same
 * reason they hand back anything at all: a primitive that passed the `ChangeEvent` through would put
 * `event.target` back into every screen, which is the element this layer exists to keep out of screens.
 *
 * `checked` is REQUIRED, not optional. An uncontrolled checkbox holds its own truth, and a gate whose state
 * the screen cannot read is a gate the screen cannot honour - `defaultChecked` would also make "not
 * pre-checked" a property of this file rather than of the screen that decides it.
 *
 * `aria-describedby` is the relationship the SCREEN owns, exactly as on `TotpCodeField` and
 * `RecoveryCodeList`: the screen holds the state that decides whether the warning is rendered and the
 * catalogue key that supplies its words, so it is the only party that can know the id. It matters here for
 * the same reason it matters on the list - a visitor who arrives at this box by rotor would otherwise be
 * asked to confirm they had saved something, with no idea why it cannot be shown again.
 *
 * `label` is a `ReactNode` the screen passes from the catalogue: rule 3 forbids a primitive from CARRYING
 * copy, not from rendering it.
 */
export const Checkbox = forwardRef<HTMLInputElement, {
  label: ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  'aria-describedby'?: string;
}>(function Checkbox({ label, checked, onChange, 'aria-describedby': describedBy }, ref) {
  const id = useId();
  return (
    <label htmlFor={id} className="mb-4 flex items-center gap-2 self-start text-step-0 text-text">
      <input
        ref={ref}
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={describedBy}
        className="h-6 w-6 shrink-0 accent-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
      />
      {label}
    </label>
  );
});
