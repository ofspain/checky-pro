import { Children, forwardRef, type ReactNode } from 'react';

/**
 * An ordered list of steps with at most one current step: an `<ol>` and its `<li>`s, the twenty-sixth primitive
 * (T105). It exists for the payment verification path, whose ORDER is the content (`tasks.md:202`): an `<ol>` says
 * so to a screen reader, where `EntryList`'s `<ul>` would not.
 *
 * **IT MARKS ONE STEP, AND ONLY THE ONE IT IS TOLD.** `current` is an index or null. That item carries
 * `aria-current="step"`, which a screen reader announces, and `font-semibold`, which is visible without colour
 * (WCAG 1.4.1). No other item is marked done, reached or upcoming: what came before is not this primitive's to claim,
 * and for a payment it would be untrue (T105 D2, OQ-T105-1: the server skips steps).
 */
export const StepList = forwardRef<HTMLOListElement, { label: string; current: number | null; children: ReactNode }>(
  function StepList({ label, current, children }, ref) {
    return (
      <ol ref={ref} aria-label={label} className="mb-4 flex list-decimal flex-col gap-1 ps-6 text-step-0 text-text">
        {Children.map(children, (child, k) => (
          <li aria-current={k === current ? 'step' : undefined} className={k === current ? 'font-semibold' : undefined}>
            {child}
          </li>
        ))}
      </ol>
    );
  },
);
