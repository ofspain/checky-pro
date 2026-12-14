<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T93 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T93 — `createRole` (`tasks.md:165`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_createRole_matchesRoleMatrix.test.tsx` | **31 / 31 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3120 / 3120 passed**, 77 files |

The whole-suite count remains **3120 / 3120**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_createRole_matchesRoleMatrix.test.tsx`:

- **31 vitest tests** across **6 ACs**.
- **34 mutation-harness rows**: 1 canary, 32 killable, 1 predicted equivalent survivor.
- Phase 7/8 harness result: **32 / 33 killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN: a "Create a role" section after the lookup, with fields and Create role; COMPLIANCE none | 3 | Strong. Asserts section renders without lookup, fields and button present, COMPLIANCE sees nothing, catalogue name field distinct from lookup's role field. |
| AC2 | Snapshot at Create role; step naming role and saying it cannot be deleted; Confirm sends `POST /admin/roles` `{name, description}` (description omitted when blank); Cancel returns focus; Enter in either field opens step | 4 | Strong. Tests snapshot isolation for both fields, trimming, blank-description omission, Cancel focus return, Enter in both fields. |
| AC3 | 201 → "Role {{name}} was created."; both fields cleared | 1 | Strong. Success line announced and focused in catalogue region; both fields cleared. |
| AC4 | 409 → "already exists"; 403; 400/500/transport → "may not have been created"; fields kept for retry | 5 | Strong. Every status mapped to its own line; fields kept; no server text. |
| AC5 | Refused locally: names T89 could not assign; description over 255 | 5 | Strong. Name refusals cover empty/blank/slash/backslash/percent/semicolon/dot/dots/65 chars; description boundary at 255 UTF-16 units with emoji; both refused at once with correct `aria-invalid`. |
| AC6 | One in flight; independent of the lookup's actions; census; `tasks.md` | 5 | Strong. Own guard blocks second create; lookup action in flight does not block create; create in flight does not block lookup; no key leaks; `tasks.md` record asserted. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| ADMIN's arrival case passes on a section that renders nothing distinctive | Found in Phase 7; row 32 now kills it. |
| Enter cases pass because Create role was pressed | Found in Phase 7; row 33 (`onSubmit` does nothing) kills both; the cases press no button. |
| The body assertions read what was typed | They read the recorded `Request`'s body (`clone().text()`); rows 12, 13. |
| The refusal cases pass because nothing ever opens | The "64 characters and padded name" case opens a step through the same path; rows 4, 6. |
| The description boundary is asserted at one side only | 128 emoji refused, 127 emoji and 255 ASCII accepted; rows 7 (code points) and 8 (off by one) each killed. |
| Lines are asserted anywhere on the screen | `catalogueRegion()` asserts exactly two regions and reads the SECOND; focus must be inside it. |
| "Both refused at once" passes on one line | Both lines and both `aria-invalid` asserted; rows 9, 10, 26. |

## 5 · Quality observations

### Strengths

1. **Independent guard is explicitly tested both ways.** The suite asserts that a lookup action (Assign role) in flight does not block create, and that a create in flight does not block a lookup action. These are behavioural statements, not implementation details.
2. **Catalogue region isolation.** The helper `catalogueRegion()` asserts exactly two `[role="status"]` elements on ADMIN's screen and reads the second, ensuring outcomes land in the right place.
3. **Description boundary is well-tested.** The 255 UTF-16-unit limit is verified with ASCII at the boundary and emoji that span surrogate pairs, catching both code-point and UTF-16 counting errors.
4. **Snapshot and body discipline.** The suite confirms both fields are snapshotted at step-open time and that the request body uses the snapshot, not the live field values.
5. **No key-name leaks.** The catch-all asserts no `admin.` catalogue key names appear in rendered copy after refusal, step, or outcome.
6. **Census and pins maintained.** Client census, T56 path pin, `<Form>` allowlist, and key-set pin were all updated and remain green.

### Minor notes (no action required)

1. The contract still only documents `201` for `POST /admin/roles`; the 409/403/400 mappings are measured, not contract-driven. This was flagged in Phase 3 and accepted.
2. The single equivalent harness survivor (TR-T93-31) is a genuine copy equivalent and is kept to catch future divergence.

## 6 · Conclusion

T93's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivor is a genuine equivalent; and the whole suite remains at **3120 / 3120**.

**Recommended verdict: approve the tests for T93.**

---

| | |
|---|---|
| **Named suite** | 31 / 31 |
| **Whole suite** | 3120 / 3120 |
| **Harness** | 32 / 33 killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
