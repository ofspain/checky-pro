<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T79 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest 2/3/1/3/1/1/2 = 13 | `it(` in the file | **Correct** |
| §4.1 families TR-T79-10 to -20 | Harness labels | **Correct** |
| **§4.1 "Gate (2-5)" and "Scope (6-9)"** | Kimi lists *"Confirm triggers on open, message missing from the step"* and *"opens outside the entry, wrong key named, no focus move"*. The rows are: **-4 Cancel revokes, -5 Confirm revokes the first listed key**; **-6 Revoke on a revoked key, -7 button text without prefix, -8 message without prefix, -9 opens in every entry** | **Wrong for six of eight rows.** Do not quote §4.1 |
| **§4.3 the canary "makes the key view never render; the AC6 case fails"** | TR-T79-1 is *"no key offers Revoke"* (`{true ? null : (`), failing **10** cases through `revokeOf()` | **Wrong** |
| §6 limits | As 07 §5, 09 §1, 10 §1 | **Correct** |

The fifth task running in which Kimi's row families or canary description diverge from the harness labels.

## 1 · The task, clause by clause

> **79. Revoke needs confirmation.** Revoke requires an explicit confirmation step. Verifies
> `apiKeyRevokeRequiresConfirmation`. Cites R26. — `tasks.md:148`

| Clause | Where it is met | Verdict |
|---|---|---|
| "revoke requires" a step: Revoke sends nothing | AC2; TR-T79-2, -3 | **MET** |
| "an explicit confirmation": only Confirm sends; Cancel sends nothing | AC3, AC4; TR-T79-4, -5, source case (one `DELETE` site) | **MET** |
| … that names what it will do, to which key | AC1, AC2, AC5; TR-T79-6 to -9 | **MET** |
| … that cannot be passed by accident (focus) | AC2, AC3, AC6; TR-T79-10 to -15 | **MET** |
| R26 *"and then call `DELETE`"* | One `DELETE`, gated (AC4) | **Partly, by design**: T80 owns the call's outcomes and the refresh |

## 2 · Traceability

| Requirement | Implemented? | Evidence | Test? |
|---|---|---|---|
| R26 confirmation | Yes (`ApiKeysScreen.tsx` `confirming`, `cancelRevoke`, `confirmRevoke`) | measured `DELETE` behaviour, Phase 0 §2 | AC1-AC6 ×11 |
| L11 | Yes (named buttons, focus to Cancel, described by the message, focus returned) | — | AC2, AC3, AC5, AC6 |
| L6 / census | Yes (`DELETE` / `non-reader` / `streams: true`) | — | census suite |

## 3 · Spec defects and carried items

| | |
|---|---|
| **OQ-T79-2** | `DELETE` of another merchant's key returns **404 `api-key-not-found`**, undocumented in `auth.yaml:393-406` (only 204). For T80 |
| **OQ-T79-3** | A malformed UUID returns **500** (backend). Unreachable from the SPA |
| Prefix uniqueness | Contract-implied, unmeasured |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2772 / 2772**, 63 files (output saved).

## 5 · Verdict

**PASS.**
