<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T90 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 2.3 | the keys include `admin.removeRoleLabel` (ten keys) | `catalogue.ts`: **0** matches | **Wrong.** Nine keys; the field is T89's and keeps `assignRoleLabel`. The design-system key-set pin lists nine |
| 2.3 | "**every** Remove message includes 'directly'" | `catalogue.ts:593-600` | **Wrong.** Only the step, success and failed lines do: the three that describe what is held. "There is no role named X." and the forbidden line make no claim about holding, so "directly" would mean nothing there |
| 2.1 | re-read on "204 and **non-401** failures" | `AccountLookup.tsx` `succeeded \|\| failed`; the AC4 case asserts one read for 404/403/409 | **Wrong, a second time** (its T89 Phase 8 said the same). Only 204, 500 and transport re-read |
| 5 | the dropped self-ADMIN refusal is a "deviation" | 04 D5 | Not a deviation: the freeze **decided** it (D5). Against the freeze there are none |
| 3 | AC1 **3**, AC5 **2** | instances | **6** and **6**; rows sum to **21** of its own 28. Eighth review with this miscount |
| 4.1-4.5, 6.2, 6.3 | separate gates; one helper; no `sub`; caveat; focus; 22 / 24, two equivalents | suite, harness | **Correct** |

## 2 · Resolution

No change.

## 3 · For the owner (Human Approval)

**FU-T90-1** (the server should refuse an ADMIN removing its own ADMIN, and the last ADMIN; nothing in the SPA can, under
R20), FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4, OQ-T82-1.

## 4 · Gates

Unchanged: named **28 / 28**; whole **3033 / 3033**; `tsc` 0; `oxlint` 0.
