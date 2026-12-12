<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T74 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T74 — Create blocked without MFA (R24) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |
| **Produces** | `artifacts/12-specification-verification.md` |

## 0 · Kimi's Phase 11, checked against source

Its verdict holds: **accept, no test change**, and it independently reproduced 2697/2697 and 30/30. **Its §4.1
row families are mis-numbered against the harness.** The verdict does not depend on them, but they must
not be quoted:

| Kimi says | The harness says (`07-mutation-harness.py`) |
|---|---|
| TR-T74-1 makes *"the `POST /api-keys` path non-existent"* | `{status === 'created' ? null : (` → `{true ? null : (`: the **form** never renders. No path is touched |
| 3, 8 are AC4 rows | -3 is *every non-201 shows the enrollment copy* (AC5); -8 is *the link goes to the wrong screen* (AC3) |
| 11, 15, 21, 29 are AC5 rows | -11 blank check (AC2), -15 201 unrecognised (AC6), -21 path moved (AC1), -29 copy echoes the title (AC3) |
| 18, 19 are AC6 rows | -18 local refusal shows enrollment copy, -19 transport failure silent: both AC5 |
| AC7 rows check *"route imports plain strings"* | No T74 row does. That is T73's `plainRouteConstant` |

## 1 · The task and its citations, clause by clause

> **74. Create blocked without MFA.** Without confirmed MFA, creation shows fixed copy. Verifies
> `apiKeyCreationRejectedWithoutMfaShowsFixedCopy`. Cites R24. — `tasks.md:143`

| Clause | Source | Where it is met | Verdict |
|---|---|---|---|
| "submit `POST /api-keys`" | R24, `requirements.md:80` | `ApiKeysScreen.tsx:66`, `{ body: { name }, parseAs: 'stream' }`; AC2 pins one request, name as typed, bearer | **MET** |
| "IF the server rejects … because MFA is not confirmed" | R24 `:80-81` | `ApiKeysScreen.tsx:70` branches on **403**. Measured: that 403 is identical for no-MFA **and** not-MERCHANT, so the SPA cannot tell which (D1, `OQ-T74-1`) | **MET, over-inclusive by necessity** |
| "fixed copy" | R24 | `catalogue.ts:448`; AC3 proves byte-identical renders under two titles and with no body | **MET** |
| "directing the user to enrollment" | R24 | `TextLink` to `/${MFA_PATH}`; AC3 asserts its `href`. The copy states the requirement, never a cause, so it is true for every account that receives the 403 (AC4) | **MET** |
| "on success … shown exactly once …" | R24 `:81-82` | **Not T74's**: T75, T76 (`tasks.md:144-145`), cited in AC7. T74 streams the 201 and holds nothing (AC6) | **OUT OF SCOPE, cited** |
| "the rejection problem type is PROPOSED, blocked on Q12" | R24 `:82`, `design.md:131` | Measured live: `api-key-not-authorized`, shared with the role check (`OQ-T74-3`). The screen reads no type, so neither outcome of Q12 changes it | **MET, spec stale** |

## 2 · Traceability matrix

| Requirement | Implemented? | Evidence | Test? | Deviation? |
|---|---|---|---|---|
| R24 submit | Yes | `ApiKeysScreen.tsx:56-75` | AC2 ×4 | Local refusal for blank / >100 UTF-16 units, the server's own rule (measured) |
| R24 refusal copy | Yes | `catalogue.ts:448-449`, `ApiKeysScreen.tsx:70` | AC3 ×3, AC4 ×2 | D1: requirement, not cause |
| R24 other failures | Yes | `failureMessage` | AC5 ×2 | D3, D8 |
| R24 key display | No, T75 | — | AC6 ×2 (key held nowhere) | — |
| §4c route `/app/api-keys` | Yes | `routes.tsx:124`, `:221`; `design.md:140` | AC1 ×3 | — |
| agents.md:82 no key in logs | Yes | no read of the body | AC6 console search; TR-T74-30 | — |

## 3 · Spec defects, ninth review

| Where | Defect |
|---|---|
| `requirements.md:82`, `design.md:131` | *"MFA-not-confirmed problem type … Not documented. Blocked on Q12"*. Measured: the server has a type, and it **is not** MFA-specific. R24's "because MFA is not confirmed" asks for a distinction the contract cannot make |
| `design.md:131` | *"A key-prefix field on `ApiKeyMetadata` … Blocked on Q12"* contradicts R25 (`requirements.md:84-86`): *"`prefix` resolved (2026-10-08)"*. T77 will hit this |

Not edited: `spec/**` is out of T74's scope. Recorded for the owner.

## 4 · Verdict

**PASS.** Every in-scope clause is met and tested; the out-of-scope clause is cited to its task.
