<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T131 · Phase 6 — Implementation Notes

**Tests only** (OQ-T131-1 a). No production file and no existing suite changed.

- **New:** `features/invoices/baseUnitAmountsScaledByTokenDecimalsWithoutNumber.test.tsx`, **36 cases**: AC1 13 (the list
  1, the detail underpaid 6 and overpaid 6), AC2 6 (the receipt), AC3 14 (9 edges with their inverse, 5 zero forms), AC4 2
  (a sentinel and the scan), AC5 1.
- One amount, `70419638529007199254` (20 digits), split into two parts that add up to it, at 0, 2, 6, 8, 18 and 255 decimals.
  Every shown form is written out.
- AC4 parses no code. It matches each `{…}` rendered between two tags that names `.amount`, `.paid` or `.difference`, over
  comment-stripped production `.tsx`, and compares the six it finds with a written list.

| Check | Result |
|---|---|
| Whole suite (two shards) | **4002/4002**, 113 files: 3966 + 36 |
| `tsc` / `oxlint` | 0 / 0 |
| Live | **not run**: Docker is down |
