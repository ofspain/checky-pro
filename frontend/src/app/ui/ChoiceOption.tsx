import { forwardRef, useId, type ReactNode } from 'react';

/**
 * One choice inside a `ChoiceGroup`: a native radio and its label, the twenty-fifth primitive (T104).
 *
 * **NATIVE, SO THE KEYBOARD IS THE BROWSER'S.** Radios sharing a `name` are one tab stop, and the arrow keys move
 * between them and select as they go; a hand-built radio group would have to re-implement exactly that, and a
 * mistake in it would be a form a keyboard user cannot complete (`agents.md:94-97`).
 *
 * The input is NESTED inside the label, as `Checkbox`'s is and for its reason: the label belongs BESIDE the control,
 * and nesting avoids a wrapper element. `htmlFor`/`id` is kept so the association is explicit, not only structural.
 * `h-6 w-6 shrink-0` is `Checkbox`'s target-size claim (WCAG 2.2, twenty-four pixels), for the same reason.
 *
 * `onChange` hands back the option's VALUE, not the event, so no screen reaches for `event.target`. `checked` is
 * required: the screen owns which option is chosen, including "none yet".
 */
export const ChoiceOption = forwardRef<HTMLInputElement, {
  label: ReactNode;
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
}>(function ChoiceOption({ label, name, value, checked, onChange }, ref) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex items-center gap-2 self-start text-step-0 text-text">
      <input
        ref={ref}
        id={id}
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="h-6 w-6 shrink-0 accent-accent outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
      />
      {label}
    </label>
  );
});
