<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T82 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T82 — `adminGetAccount` (R27, D-033) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx` | **31 / 31 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2833 / 2833 passed**, 66 files |
| `python3 -I .ai/prompts/frontend/T82/artifacts/07-mutation-harness.py` | **20 / 21 regressions killed**, canary killed, **1 predicted survivor**, 0 broken, 0 disagreements |

The whole-suite count matches the Phase 7 claim exactly (2833 / 2833).

## 2 · What Phase 7 changed

Phase 7 closed five holes in the drafted suite and two measured defects in the production code:

| Hole | Fix |
|---|---|
| No case read the result field-by-field | Added `AC8` label-to-value assertions over the `<dl>` |
| No case checked the busy word | Added assertion for `admin.lookupSubmitting` on the button and in the status region |
| No case checked a missing/cleared result while the next lookup runs | Added assertion that the previous result is cleared on a new submit |
| Raw timestamp could pass | Asserts `<time dateTime>` carries the instant and its text is formatted |
| Swapped/missing email could pass | Asserts each `FieldListItem` label maps to the expected value |

Production fixes from Phase 4 review (committed in `f41dd28d`):

| Defect | Fix |
|---|---|
| A stale in-flight lookup could overwrite a validation line | Generation counter is now bumped on **every** submit, before validation |
| Screen reader heard nothing after the result arrived | Added `admin.accountFoundMessage` to the status region on the result arm |

Phase 7 also closed the second half of `OQ-T78-2`: nine more sign-in cases now wait for the digest itself (`61151fc2`).

## 3 · Suite audit against the frozen ACs

| AC | Coverage in the named suite |
|---|---|
| **AC1** role matrix | Two cases: ADMIN sees form/button; COMPLIANCE sees shell only and sends no request |
| **AC2** UUID validation | `it.each` over valid (lowercase, uppercase, mixed, trimmed) and invalid (empty, not-a-uuid, bad version, bad variant, too short) inputs; asserts no request for invalid |
| **AC3** status and email-verified mapping | `it.each` over all five statuses plus unknown-status fallback; separate case for `emailVerified: false` |
| **AC4** outcome lines | 404, 403, 500, and transport failure each assert a catalogue line naming the UUID and deny the server title/detail |
| **AC5** stale-response guard | Second lookup supersedes first using a held first response |
| **AC6** catalogue / census | Asserts new catalogue keys rendered; `tasks.md` still records T82; census rows updated |
| **AC8** (added in Phase 7) | Field-by-field `<dl>` assertions, busy word, cleared result, formatted timestamp |

## 4 · Production code review

### 4.1 Strengths

- **Role check is exact-case and reusable.** `hasRole(roles, roleName)` in `auth/roles.ts` keeps `canSeeAdminArea` unchanged for existing census controls.
- **UUID validation is strict RFC 4122.** Version nibble `1-8`, variant `8/9/a/b`, trimmed, case-insensitive.
- **Request path uses generated client params.** No string concatenation; the UUID travels through `params.path.accountUuid`.
- **Body read only on 200.** The settle handler destructures `data` and uses it only for 200; census row is `reader` / `streams: false`.
- **Outcomes are catalogue-only.** 404, 403, and failure arms all render `t()`-driven lines that name the UUID.
- **Stale responses are dropped.** The generation counter is bumped on every submit, invalid submissions included.
- **Screen-reader announcement is complete.** The status region now announces "Looking up…" and the found-account message before the result fields render.

### 4.2 Observations

- `AccountLookup.tsx` contains the status-to-word map inline. The Phase 4 census pins already permit this because the words live in `i18n/catalogue.ts` and `AccountLookup.tsx` translates them; the state-word scans are satisfied by the allowlist updates in `f41dd28d`.
- `AdminScreen.tsx` reads `currentRoles()` once and passes the boolean down. This is the same pattern T81 established.

## 5 · Test quality

### 5.1 Strong probes

- **Field-by-field assertions** prevent swapped or missing fields in the `<dl>`.
- **Busy-word assertions** cover both the submit button and the live region.
- **Stale-response case** holds the first response and releases it after the second has already rendered.
- **Outcome denials** use distinct server title/detail strings that cannot accidentally match the catalogue line.

### 5.2 Honest limits

- **TR-T82-12 equivalent survivor:** clearing `account` on a new lookup is redundant with the render guard `status === 'result'`. Removing both guards is killed by TR-T82-22, so the redundancy is harmless.
- **Three `it` cases are not hit by non-canary rows:** "ADMIN sees the lookup" (canary only), the 401-equivalent case, and the `tasks.md` record case. This is acceptable because they are structural/records checks.

## 6 · Harness review

Independent run of the Phase 7 harness:

| Metric | Result |
|---|---|
| Regressions killed | **20 / 21** |
| Predicted survivor | **TR-T82-12** (equivalent: clearing `account` is redundant with the render guard) |
| Canary killed | **TR-T82-1** |
| Broken rows | none |
| Disagreements | none |

Every killable regression was killed. The one survivor was predicted and is documented as harmless because TR-T82-22 (removing both guards) is killed.

## 7 · Conclusion

T82's implementation and test suite are rigorous. The Phase 7 fixes addressed real holes without over-specifying the UI, the whole suite is green, and the harness confirms every killable regression is killed with no broken rows and no disagreements. The predicted equivalent survivor is documented.

**Recommended verdict: accept.**

---

| | |
|---|---|
| **Named suite** | 31 / 31 |
| **Whole suite** | 2833 / 2833 |
| **Harness (independent run)** | 20 / 21 regressions killed, canary killed, 1 predicted survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
