<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T86 · Phase 12 — Specification Verification

## 0 · Kimi's Phase 11, checked

Verdict: **accept, no change**.

| Claim | Checked | Verdict |
|---|---|---|
| §3 manifest AC1 **3**, AC6 **4** | instances | **6** and **5**; rows sum to 20 of its own 24 (as its Phase 8) |
| §6 row 27 "documented as **equivalent**" | 07 §1 | **Wrong**, as in T85: removing the 401 branch puts a line on screen. Untested, not equivalent (OQ-T85-4) |
| §5.5 rows 22-23 are "Pass 2 rows", killed by "the key-leak case" | per-case audit (07 §2) | **Wrong on both.** Pass 1 rows; neither touches the key-leak case, which **only row 29** (pass 2) kills |
| §5.2 the step-names-A assertion "kills TR-T86-25 **and TR-T85-10**" | T85's run | T85-10 (Confirm acts on the field) was killed **before** that assertion existed, by the POST path. The assertion kills **T86-25 in both suites** |
| §5.3 AC6's three Enter cases "kill rows 16-19" | audit | 17-19 yes; **16 is killed only by AC5's busy case** |
| §4.1 pass 2 described | labels 28-33 | **Correct**; its Phase 8 omission is fixed |

## 1 · The task, clause by clause

> **86. adminReinstateAccount.** Verifies `adminOperation_adminReinstateAccount_matchesRoleMatrix`. Cites R27. — `tasks.md:158`

| Clause (R27) | Where it is met | Verdict |
|---|---|---|
| ADMIN is offered `adminReinstateAccount` | lookup action on a shown `SUSPENDED`; both 200 outcomes (`ACTIVE`, `PENDING_VERIFICATION`); rows 2-7 | **MET** |
| COMPLIANCE is offered it | the form's Reinstate (owner, OQ-T84-4); rows 8-26, 28-33 | **MET** |
| COMPLIANCE sees no account detail | body unread (spies; row 24); stateless 409 (row 12); no `GET` (T56) | **MET** |
| Its own named test | 24 cases | **MET** |

## 2 · Traceability

| Requirement | Implemented | Evidence | Test |
|---|---|---|---|
| R27 | `AccountLookup.tsx`, `ComplianceAccountActions.tsx` | live: SUSPENDED → ACTIVE (verified) / PENDING_VERIFICATION (unverified); 409 ACTIVE/PENDING/DELETED; MERCHANT 403; 404 | AC1-AC6 ×24 |
| D-033 / OQ-T84-4 | form reads no body, no `GET` | census `non-reader` ×2; T56 `POST ×2` | AC3, AC4 |
| L4 | gate `=== 'suspended'`; copy row `reinstateAlreadyLiftedMessage` | T28 | inherited |
| L11 | action buttons all busy; step focus; Cancel to the opener; Enter validates | rows 15, 16-21 | AC3, AC5, AC6 |

## 3 · Carried

OQ-T85-4 (401), OQ-T85-3, OQ-T83-4, OQ-T82-1, FU-T39-1.

## 4 · Final gates

`tsc` 0, `oxlint` 0, **2924 / 2924**, 70 files.

## 5 · Verdict

**PASS.**
