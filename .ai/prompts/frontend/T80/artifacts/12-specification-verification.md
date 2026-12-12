<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T80 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest 1/1/1/1/1/2/2/2 = 11 | `it(` in the file | **Correct** |
| §4.1 refresh, busy, focus families (-9 to -16) | Harness labels | **Correct** |
| **§4.1 "Gate/call (-2, -3, -17): … DELETE sent from elsewhere"** | No row sends a `DELETE` from elsewhere (that is T79's source case). -2 and -3 are a failure and a 404 **reported as success** | **Wrong** |
| **§4.1 "Outcome lines (-4 to -8): … no message, wrong line for status"** | -5 is a transport failure reported as **nothing**; -6 is the line **naming the first listed key** | **Wrong for two of five** |
| **§4.2 the canary "makes the key view never render; AC2 and AC7 fail"** | TR-T80-1 is *"the outcome line never renders"*, failing **six** cases (AC2, AC3, AC4, AC6 settle, both AC7) | **Wrong** |

The sixth task running in which Kimi's canary or row families diverge from the harness labels.

## 1 · The task, clause by clause

> **80. Revoke calls DELETE.** Confirmed revoke calls `DELETE /api-keys/{keyUuid}`. Verifies
> `apiKeyRevokeCallsDeleteAfterConfirm`. Cites R26. — `tasks.md:149`

| Clause | Where it is met | Verdict |
|---|---|---|
| "confirmed revoke calls `DELETE /api-keys/{keyUuid}`" | AC1 (path, bearer, once); TR-T80-17. T79 AC4 for "only after Confirm" | **MET** |
| … and the visitor learns what it came to | AC2-AC4, named lines, no server text; TR-T80-2 to -8 | **MET** |
| … and the list tells the truth | AC2-AC4 one refresh each; TR-T80-9 to -11 | **MET** |
| … a 401 is the session's, not the revoke's | AC5; TR-T80-4 | **MET** |
| L11: busy, focus kept | AC6, AC7; TR-T80-12 to -16 | **MET** |

## 2 · Traceability

| Requirement | Implemented? | Evidence | Test? |
|---|---|---|---|
| R26 `DELETE` after confirmation | Yes (`confirmRevoke`) | measured statuses (T79 Phase 0) | AC1-AC5 ×5 |
| L11 | Yes (`aria-busy`, `FocusHolder`, existing `StatusRegion`) | — | AC6, AC7 ×4 |
| L6 / census | Unchanged `non-reader` / `streams: true` | census passes unedited | census suite |

## 3 · Spec defects and carried items

| | |
|---|---|
| **OQ-T79-2** | The 404 `api-key-not-found` is handled but still **undocumented** in `auth.yaml:393-406` (contract defect, recorded; `contracts/**` out of scope) |
| OQ-T78-2 | The flake, now with a suspect file |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2783 / 2783**, 64 files (output saved).

## 5 · Verdict

**PASS.** R24-R26 (the API-key screen, T74-T80) are now complete.
