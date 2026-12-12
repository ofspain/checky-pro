import { forwardRef, useId, type ReactNode } from 'react';

/**
 * A labelled single-line text input (T74, first reader: the API-key name).
 *
 * The first field that takes free text. It follows `EmailField` and `PasswordField` exactly, for
 * `ui/index.ts`'s rule 2: `type="text"` and the `htmlFor`/`id` pair are its
 * contract, so they are set here and are not props. `aria-invalid` and `aria-describedby` ARE props, for the
 * reason `PasswordField` gives: only the screen knows whether the value is wrong and which line says why.
 *
 * NO `maxLength`. A browser `maxlength` truncates what the visitor types or pastes without a word, and a
 * name the screen silently shortened is not the name they chose. The screen judges length and SAYS so.
 */
export const TextField = forwardRef<HTMLInputElement, {
  label: ReactNode;
  value: string;
  onChange: (next: string) => void;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}>(function TextField(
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
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={ariaInvalid}
        aria-describedby={describedBy}
        className="mb-2 rounded-md border border-muted bg-surface px-3 py-2 text-step-0 text-text outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
      />
    </>
  );
});
