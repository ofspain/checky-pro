<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T132 · Phase 7 — Self Review

## 1 · Results

| Check | Result |
|---|---|
| Harness, whole suite per row (`07-mutation-harness.txt`) | **13/13 regular rows killed**, all own; canary killed; no survivors, broken rows or disagreements |
| Per-case, rows 1-9 and the record | 11 of 17 failed. Not failed: the importer check, the list's file, the four 20-digit watch cases, and the two sentinels |
| Rows 10-14, added for those | each fails its target on the named suite |
| **Per-case, final** | **15/17**; the two sentinels are controls |

## 2 · What the suite adds

00 §4's five conversions (rows 2-6) are killed **only by this suite**, and so are rows 7, 8 and 11: a comparison, a loose `==`,
and a new importer. Rows 12-14 name the amount, so T99's scan catches them too; row 9 is also caught by T131's scan.

## 3 · For the reviewer

- **A new numeric operation fails the test even when it is right.** That is the upkeep 04 accepted: the failure names the
  expression, and someone decides whether it touches an amount.
- **Still missed:** a numeric helper in a file that does not import `amount.ts`. T99's module list catches it only if the name
  holds `amount`.
- A binary `+` is not listed. On this path it joins strings; turning an amount into a number takes a listed operation first.
- The 20-digit watch cases catch only a conversion whose result is dropped. A kept one changes what is shown, which T131 catches.
- **Not checked:** the live endpoint.
