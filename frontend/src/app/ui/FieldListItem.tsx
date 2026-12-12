import { forwardRef, type ReactNode } from 'react';

/**
 * One label and its value: a `<dt>` and a `<dd>`, as a fragment so the pair are direct children of the
 * `FieldList`'s `<dl>`, which is what associates them. The ref forwards to the VALUE, the element a caller
 * would read or focus. `label` comes from the catalogue, through the screen (rule 3).
 */
export const FieldListItem = forwardRef<HTMLElement, { label: ReactNode; children: ReactNode }>(
  function FieldListItem({ label, children }, ref) {
    return (
      <>
        <dt className="font-medium text-muted">{label}</dt>
        <dd ref={ref} className="break-all text-text">{children}</dd>
      </>
    );
  },
);
