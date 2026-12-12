<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T78 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T78 — List never shows a secret (R25) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest: T77 17 + T78 7 + shared 2 = 26 | `it(` in the file | **Correct** |
| §4.1 row families, -2 to -16 | Harness labels | **Correct** |
| §4.3 the canary fails "AC1 and AC2" | `07-mutation-run-pass1.txt`: it fails AC1, AC2, **AC6** and T77's three AC7 cases (31 failures across files) | **Incomplete**, not wrong |
| §1 "15 / 15" in one run | My record is the 12-row run + TR-T78-14 alone + TR-T78-15/16 before and after the fix, each alone. I made no single 15-row run; Kimi reports one | Consistent with mine; not independently re-run here |

## 1 · The task, clause by clause

> **78. List never shows a secret.** No secret field is rendered anywhere in the list. Verifies
> `apiKeyListShowsOnlyContractFieldsAndNeverSecrets`. Cites R25. — `tasks.md:147`

| Clause | Where it is met | Verdict |
|---|---|---|
| "no secret field is rendered" | T77 AC4 (allow-list, two named extras, source scan) + T78 AC3 (eight extras of any name and shape); TR-T78-8, -9 | **MET** |
| … including the created key's secret | AC1 (after refresh), AC2 (while shown); TR-T78-6, -7 | **MET** |
| … including a credential the server wrongly puts in `prefix` | D1 guard, AC4; TR-T78-2, -3, -5 | **MET** |
| "anywhere in the list", its failure arm | AC5; TR-T78-10 | **MET** |
| … and nothing leaves through storage, URL, history or console | AC6; TR-T78-11 to -16 | **MET** |

**Not guarded, by decision (D4):** a credential in `name` or a timestamp field.

## 2 · Traceability

| Requirement | Implemented? | Evidence | Test? |
|---|---|---|---|
| R25 never secret material | Yes: T77 allow-list + `prefixForDisplay` (`ApiKeysScreen.tsx:73`, used `:271`) | measured prefix shape | T77 AC4 ×2, T78 ×7 |
| contract `prefix` non-secret | Guarded against violation | `auth.yaml:837-840` | AC4 |
| L3 / L16 | Yes | — | AC6 |

## 3 · Final gates

`tsc` 0, `oxlint` 0, **2759 / 2759** (output saved in full).

## 4 · Verdict

**PASS.** No spec defect new to this task. Carried: `design.md:131`, `OQ-T78-2` (the uncaptured flake).
