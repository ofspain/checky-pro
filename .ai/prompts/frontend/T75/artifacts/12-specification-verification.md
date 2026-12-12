<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T75 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | all prior artifacts; `artifacts/11-test-review.md` (Kimi 2.7) last |

## 0 · Kimi's Phase 11, checked against source

The verdict holds: **accept, no test change**. Kimi reproduced 17/17, 2715/2715 and 35/35 + 4 EQUIV. Three of
its descriptions are wrong against the harness, and **the canary error repeats T74 Phase 11's word for word**:

| Kimi says | The harness says |
|---|---|
| TR-T75-1 *"makes the `POST /api-keys` path non-existent"* | `{showingKey ? (` → `{false ? (`: the **key view** never renders. No path is touched |
| TR-T75-40 *"drops the empty-string test in `keyFrom`"* | It mutates `showingKey` (`ApiKeysScreen.tsx:143`). `keyFrom` has no empty-string test; it returns any string |
| §4.1 families: 7, 8 under AC2; 16 under AC3; 26 under AC5; 30-34 under AC7; 37, 38 under AC1 | 7-9 are the warning relationships (AC1); 16 is the live region (AC2); 26 is a non-string key (AC6); 30 and 31 are fixture and citation, but **32-34 are EQUIV**; 38 is dismiss focus (AC4) |

## 1 · The task, clause by clause

> **75. Plaintext shown once.** The `ck_live_` key is shown exactly once with an acknowledgement. Verifies
> `apiKeyIsShownExactlyOnceWithAcknowledgement`. Cites R24. — `tasks.md:144`

| Clause | Source | Where it is met | Verdict |
|---|---|---|---|
| "On success it SHALL show the `ck_live_` key" | R24 `requirements.md:81` | The 201, and only it, parsed (`:101-106`); `KeyText` at `:177`, monospace because the measured secret holds `l I 1 0 O` | **MET** |
| "exactly once" | R24; `auth.yaml:375-376` | AC1 **counts** occurrences in the screen's text: 1, including after re-renders (TR-T75-2, -37) | **MET** |
| "with a copy action" | R24 | `copyKey` `:115-131`: one `writeText(createdKey)` from state; outcome announced (TR-T75-11..-16) | **MET** |
| "and an acknowledgement" | R24 | `Checkbox` `:179`, unticked, gating Done (TR-T75-17, -18) | **MET** |
| no storage, no logs | R29 `:101-103`, agents.md:82, L3, L16 | AC5 (TR-T75-23..-25); T74's searches kept and now driver-probed | **MET** |
| live region, keyboard, focus, catalogue words | L11 | outcome in `StatusRegion`; heading focus after 201 and dismiss (TR-T75-10, -38); seven `apiKeys` keys | **MET** |
| "cannot be displayed again" after dismiss | `tasks.md:145` | **T76's.** T75 clears the key on dismiss, but TR-T75-33 (EQUIV) proves no render-level case can see state retained | **OUT OF SCOPE, handed over with the instrument gap named** |

## 2 · Traceability matrix

| Requirement | Implemented? | Evidence | Test? | Deviation? |
|---|---|---|---|---|
| R24 show once | Yes | `:143`, `:177`, `KeyText.tsx` | AC1 ×4 | D1 overruled Phase 3's `role="img"` |
| R24 copy action | Yes | `:115-131` | AC2 ×4 | D4 adds the generation ref Phase 3 missed |
| R24 acknowledgement | Yes | `:179-185` | AC3, AC4 | — |
| R24 / R30 unreadable 201 | Yes | `keyFrom` `:46`, `:190-195` | AC6 | D7: an ungated way back |
| R29 / agents.md:82 | Yes | one `useState`, nothing else | AC5, T74 AC6 | — |

## 3 · Spec defects, tenth review

| Where | Defect |
|---|---|
| `package.md:398-402` (Q12(c)) | Says the MFA problem type *"does not exist"*. Measured: `api-key-not-authorized` (T74 §0). `OQ-T75-3` |
| `design.md:131` | Still lists `prefix` as blocked; R25 resolved it on 2026-10-08. Measured live: `GET /api-keys` returns `prefix` = the key's text before the `.` (T75 frozen §0). T77 will meet it |

## 4 · Verdict

**PASS.** Every clause of R24 that T75 owns is met and tested. The "never again" clause is T76's, handed over
with a measured note on why a render suite cannot prove it.
