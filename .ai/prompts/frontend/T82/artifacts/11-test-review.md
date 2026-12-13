<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T82 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T82 — `adminGetAccount` (R27, D-033) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx` | **32 / 32 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2834 / 2834 passed**, 66 files |
| `python3 -I .ai/prompts/frontend/T82/artifacts/07-mutation-harness.py` | **21 / 22 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded seven observations.

| Item | Verdict |
|---|---|
| COMPLIANCE "no input, no button" asserts absence over an empty set | True, probed by the ADMIN case through the same helpers; TR-T82-2 kills it |
| Invalid entries pass because line exists elsewhere | `admin.enterAccountId` is used only by the status region; TR-T82-3 kills all five |
| Version and variant cases pass for a different reason | Hand mutants fail exactly their own case (Phase 9 §1) |
| Outcome cases only deny server title/detail | Each also asserts its own line; rows 6, 7, 8, 21 kill by the right case |
| `fields()` returns empty map when no `<dl>` | Labels-in-order assertion fails on empty map; rows 18–20 killed through it |
| "Clears previous result" passes before first result | Asserts first status word before second submit |
| Busy words asserted only on the button | **Was true; closed at Phase 9 (TR-T82-23)** |
| The 401 case | Equivalent by construction: sign-out unmounts the screen first |

## 3 · The test manifest

The named suite contains **32 vitest tests** across **8 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | ADMIN sees form/button; COMPLIANCE sees shell only and sends no request |
| AC2 | 6 | Valid UUIDs (lower, upper, mixed, trimmed); invalid (empty, not-a-uuid, bad version, bad variant, short); no request for invalid |
| AC3 | 7 | Five known statuses map to catalogue words; unknown status → `admin.statusUnknown`; `emailVerified: false` |
| AC4 | 4 | 404, 403, 500, transport failure each render a catalogue line naming the UUID; server title/detail denied |
| AC5 | 1 | Second lookup supersedes first via held response |
| AC6 | 2 | Every new catalogue key rendered through `t()`; task recorded in `tasks.md` |
| AC7 | 3 | Invalid submit during in-flight lookup not overwritten; found account announced in live region; 401 left to session boundary |
| AC8 | 4 | Field-by-field `<dl>` assertions; busy word on button; busy word in live region; previous result cleared on new lookup |
| AC9 | 1 | (harness row TR-T82-23) live region reads exactly `admin.lookupSubmitting` while in flight |

## 4 · Harness review

### 4.1 Independent run: 21 / 22 regressions killed

The harness rows cover:

- **Matrix (TR-T82-2):** COMPLIANCE offered the lookup.
- **Validation (TR-T82-3 to -5):** no validation, untrimmed send, case-sensitive refusal.
- **Outcomes (TR-T82-6 to -9, -21):** 404/403/failure misclassified, not-found line omits UUID, unexpected status reported as not-found.
- **Generation guard (TR-T82-10, -11, -22):** invalid submit does not bump generation, no guard, both render guards removed.
- **Equivalent (TR-T82-12):** clearing `account` redundant with render guard.
- **Announcement (TR-T82-13, -14, -23):** found account not announced, no busy word on button, no busy word in live region.
- **Result fields (TR-T82-15 to -20):** raw unknown status, swapped status words, inverted email verification, missing email, raw timestamp, swapped ID/email fields.

### 4.2 No broken rows and no disagreements

The independent run reports 0 broken and 0 disagreements. Every row's outcome matches its prediction.

### 4.3 The canary is live

TR-T82-1 removes the lookup from `AdminScreen`. It is expected to fail many ADMIN cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 Field-by-field `<dl>` reading prevents swapped cells

AC8's `fields()` helper pairs each `<dt>` with its following `<dd>`. The labels-in-order assertion fails if any field is missing or swapped.

### 5.2 Generation guard is tested through two paths

AC5 and AC7 both exercise the generation counter: a stale successful response and an invalid submit during an in-flight lookup.

### 5.3 Live region is asserted separately from the button

TR-T82-23 added in Phase 9 ensures the "Looking up…" line is announced, not just shown on the button.

### 5.4 Outcome cases deny the right server text

Each outcome case asserts the catalogue line AND denies a server-specific string, so passing for the wrong reason is impossible.

## 6 · Limitations honestly recorded

- **TR-T82-12 is a predicted equivalent survivor.** It documents that clearing `account` is redundant with the render guard.
- **The 401 case is equivalent by construction.** Sign-out unmounts the screen before a lookup outcome can render, so no mutant can separate the two behaviours.
- **D6 (stale between navigations)** remains a documented limit from T81.
- **Open questions OQ-T82-1/2/3** are recorded for human approval but do not block the suite.

## 7 · Conclusion

T82's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivor is documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 32 / 32 |
| **Whole suite** | 2834 / 2834 |
| **Harness (independent run)** | 21 / 22 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
