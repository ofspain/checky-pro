<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T77 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T77 — List shows contract fields (R25) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**. Kimi reproduced 19/19, 2752/2752 and 32/33.

| Claim | Checked | Verdict |
|---|---|---|
| §3 cases per AC: 1/3/3/1/2/3/1/3/2 = 19 | `it(` in the file | **Correct** |
| §4.1 row families | Against the harness labels | **Correct** |
| §4.3 the canary fails **twelve** cases | `07-mutation-run.txt`: `12 failed of 2752` | **Correct**. **My `07-self-review.md` §1 says 11**: that was pass 1, before the stale-failure case. Corrected here |
| §4.2, §6 TR-T77-34 "EQUIV" / "unfalsifiable" | Declared `"survivor"`; a cast-aware scan would kill it | **Wording**, as in 09 §1: a scan limit, falsifiable in principle |

## 1 · The task, clause by clause

> **77. List shows contract fields.** The list shows `name`, `prefix`, `scopes`, `createdAt`, `lastUsedAt`,
> `expiresAt`, and `revokedAt`. Verifies `apiKeyListShowsOnlyContractFieldsAndNeverSecrets`. Cites R25. — `tasks.md:146`

| Clause | Where it is met | Verdict |
|---|---|---|
| "the list shows `name`, `prefix`" | AC1, byte-for-byte, padding kept; TR-T77-5/6/7/8 | **MET** |
| "`scopes`" | AC3, in order, empty named; TR-T77-9/10/11 | **MET** |
| "`createdAt`, `lastUsedAt`, `expiresAt`, `revokedAt`" | AC2: exact `dateTime`, formatted text, three distinct null words, unparseable survives; AC6 revoked stays; TR-T77-12 to -18 | **MET** |
| R25 "never display secret material" (shared with T78) | AC4: allow-list render; extras and `keyUuid` in no text or attribute; source scan; TR-T77-2/3/4/31/32/33 | **MET for T77's part**; T78 owns the clause (`OQ-T77-3`) |
| Load states, refresh, races (L11, D3-D8) | AC5, AC7; TR-T77-19 to -28 | **MET** |

## 2 · Traceability

| Requirement | Implemented? | Evidence | Test? |
|---|---|---|---|
| R25 seven fields | Yes (`ApiKeysScreen.tsx`, the `keys.map` list) | measured live, Phase 0 §2 | AC1-AC3, AC6 ×8 |
| R25 never secrets (part) | Yes (allow-list) | — | AC4 ×2 |
| L11 | Yes (`EntryList` `aria-label`, `<dl>`, `<time>`, `StatusRegion`) | — | AC1, AC5 |
| L6 / census | Yes (`GET` / `reader` / `streams: false`) | — | census suite |

## 3 · Spec defects

| | |
|---|---|
| **`design.md:131`** | Still says *"A key-prefix field on `ApiKeyMetadata` … Not documented. Blocked on Q12."* R25 (`requirements.md:85-86`) resolved it 2026-10-08, the contract carries it, and it is **measured present**. Stale; recorded, not edited (`spec/**` is out of scope) |
| **`OQ-T77-3`** | Tasks 77 and 78 verify the same suite name; the split of R25 between them is by sentence, not by test |

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2752 / 2752** across 62 files, run after Phase 11 on a clean tree.

## 5 · Verdict

**PASS.**
