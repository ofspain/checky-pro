import { forwardRef, type ReactNode } from 'react';

/**
 * A group of mutually exclusive choices and the question it answers: a `<fieldset>` and its `<legend>`, the
 * twenty-fourth primitive. T104 needed it to let a merchant pick a chain, the first choice in this bundle that is one
 * of a fixed set rather than free text (OQ-T104-1).
 *
 * **IT RENDERS THE GROUP, NOT THE OPTIONS**, for the reason T77 split `FieldList` from `FieldListItem`: no primitive
 * renders more than two elements, and a fieldset, a legend, a label and an input would be four. `ChoiceOption` is the
 * other half. The `<legend>` is what a screen reader announces on entering the group, so each option's own label can
 * stay short ("Ethereum") and still be understood.
 *
 * `aria-invalid` and `aria-describedby` sit on the fieldset because the refusal is about the GROUP - no option chosen -
 * not about any one radio. The screen owns the id, as it does for every field's refusal line.
 */
export const ChoiceGroup = forwardRef<HTMLFieldSetElement, {
  legend: ReactNode;
  children: ReactNode;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}>(function ChoiceGroup({ legend, children, 'aria-invalid': ariaInvalid, 'aria-describedby': describedBy }, ref) {
  return (
    <fieldset
      ref={ref}
      aria-invalid={ariaInvalid}
      aria-describedby={describedBy}
      className="mb-4 flex flex-col gap-2 text-step-0 text-text"
    >
      <legend className="mb-1 text-step-0 text-text">{legend}</legend>
      {children}
    </fieldset>
  );
});
