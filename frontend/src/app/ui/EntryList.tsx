import { Children, forwardRef, type ReactNode } from 'react';

/**
 * A labelled list of entries, one `<li>` per child: the API keys of task 77, each a `FieldList`.
 *
 * **IT IS A LIST FOR THE REASON `RecoveryCodeList` IS.** Several adjacent description lists announce as
 * unrelated groups, so a screen-reader visitor could not tell how many keys there are or where one ends. A
 * `<ul aria-label>` announces "list, N items". Phase 3 proposed sibling `<dl>`s; the freeze refused (T77 D1).
 *
 * `<ul>`, not `<ol>`: the server's order is creation order, but the contract promises none, so the list asserts
 * none. The children's own keys are kept: `Children.map` carries each child's `key` onto its `<li>`.
 */
export const EntryList = forwardRef<HTMLUListElement, { label: string; children: ReactNode }>(
  function EntryList({ label, children }, ref) {
    return (
      <ul ref={ref} aria-label={label} className="mb-4 flex flex-col gap-4 text-step-0 text-text">
        {Children.map(children, (child) => <li>{child}</li>)}
      </ul>
    );
  },
);
