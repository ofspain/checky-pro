import { forwardRef, type ReactNode } from 'react';

/**
 * A description list: one record's labelled fields (task 77, an API key's seven). Its children are
 * `FieldListItem`s. Split from the item so neither file renders three elements (T77 Phase 3, accepted).
 */
export const FieldList = forwardRef<HTMLDListElement, { children: ReactNode }>(
  function FieldList({ children }, ref) {
    return (
      <dl ref={ref} className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-step-0 text-text">
        {children}
      </dl>
    );
  },
);
