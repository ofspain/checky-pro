<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T88 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T88 — `getEffectiveRoles` (`tasks.md:160`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_getEffectiveRoles_matchesRoleMatrix.test.tsx` | **24 / 24 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2970 / 2970 passed**, 72 files |
| `python3 -I .ai/prompts/frontend/T88/artifacts/07-mutation-harness.py` | **21 / 24 regressions killed**, canary killed, **2 predicted survivors**, **1 equivalent row**, **0 broken** |

The whole-suite count is 2970 / 2970, up by 24 tests from the T87 baseline of 2946, which matches the new T88 suite exactly.

## 2 · What the implementation does

### 2.1 `AccountLookup.tsx` (ADMIN surface)

- Added a `roles` state of type `{ kind: 'loading' } | { kind: 'loaded'; names: string[] } | { kind: 'failed' } | null`.
- Added a separate `rolesGeneration` ref, incremented on every `submit()` and action confirmation.
- On a successful lookup (`response.status === 200`), calls `loadRoles(target)` with the trimmed UUID from the lookup.
- `loadRoles` sends `GET /admin/accounts/{accountUuid}/roles`, validates the response is an array of strings, sorts it, and stores it; any non-401 failure stores `{ kind: 'failed' }`.
- The roles generation check ensures late roles replies (success or failure) for a superseded lookup do not render beside a newer account.
- Added a `FieldListItem` labelled `admin.rolesLabel` that renders loading, sorted names joined by `, `, `admin.rolesNone`, or `admin.rolesFailed`.

### 2.2 `ComplianceAccountActions.tsx`

- Unchanged. COMPLIANCE never sees the lookup and never reaches `/admin/accounts/{accountUuid}/roles`.

### 2.3 Catalogue additions

- `admin.rolesLabel: 'Roles'`
- `admin.rolesNone: 'None'`
- `admin.rolesLoading: 'Loading…'`
- `admin.rolesFailed: 'Could not be loaded'`

### 2.4 Census and pin updates

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` updated with a `reader` row for `AccountLookup.tsx` GET `/admin/accounts/{accountUuid}/roles`.
- `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` updated to expect two GET paths in `AccountLookup.tsx`.
- T82 suite updated to account for the second request on successful lookups.

## 3 · Test manifest

The named suite contains **24 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 2 | ADMIN: Roles row appears after Created; COMPLIANCE: no roles request, no field list |
| AC2 | 4 | Lookup first, then roles; field changed to B still reads A's roles; 404/403/500/transport do not read roles; invalid entry sends nothing |
| AC3 | 5 | Names sorted and joined; empty list shows None; loading then names; 500/403/transport/object/number/non-JSON show failed line and keep account visible; no server text |
| AC4 | 3 | A's roles landing after B shown do not render; A's failure after B shown does not mark B failed; action confirmed while roles load does not stop them |
| AC5 | 1 | Markup in role names is text, not HTML; unknown name renders as itself |
| AC6 | 2 | No key name leaks across loading/failed/empty states; T88 recorded in `tasks.md` |

## 4 · Notable implementation strengths

### 4.1 Separate roles generation counter

`rolesGeneration` is independent of `generation`. Actions increment `generation` but not `rolesGeneration`, so a confirmed action does not discard an in-flight roles read (AC4, third case). A new lookup increments both, superseding roles.

### 4.2 Roles state is null until a lookup succeeds

`setRoles(null)` is called at the start of every `submit()`, so no stale Roles row appears while loading or after a non-200 lookup.

### 4.3 Validation of the roles response

The code checks `Array.isArray(data) && data.every((name) => typeof name === 'string')`. A malformed 200 (object, mixed types, non-JSON) is treated as failed rather than crashing.

### 4.4 Plain-text rendering

Role names are joined with `, ` and rendered as a text child, so markup characters appear literally and no HTML injection is possible.

### 4.5 COMPLIANCE is proven unchanged

AC1's COMPLIANCE case performs an unlock action and asserts the request list contains only the POST, with no `/roles` and no `dt` element.

## 5 · Deviations from the frozen brief

None observed. The implementation matches the design challenge: automatic fetch, separate roles state, replaced on each lookup, sorted rendering, and no COMPLIANCE change.

## 6 · Harness review

### 6.1 Phase 7 reports 21 / 21 killable regressions killed

The harness covers:

- **Fetch trigger and superseding (TR-T88-1 to -6):** roles never read, share actions' generation, late reply unchecked, late failure unchecked, new lookup doesn't supersede, action supersedes.
- **Target correctness (TR-T88-7 to -8, -20 to -25):** roles read for field not target, roles read on 404, COMPLIANCE unlock reads roles, roles read twice, roles read on 403/other/transport/invalid entry.
- **Rendering (TR-T88-9 to -17):** unsorted, space separator, empty as nothing, failed says Loading, numbers accepted, transport as empty, label as Loading, markup parsed, non-200 keeps Loading.
- **Predicted survivors (TR-T88-18 to -19):** 401 shows failed line, new lookup doesn't clear roles.

### 6.2 Predicted survivors and equivalent row

- **TR-T88-18 predicted survivor:** a 401 roles read shows the failed line. No case drives a 401.
- **TR-T88-19 predicted survivor:** `submit()` not clearing roles. Equivalent by construction because the 200 that shows the next account sets Loading in the same batch.
- **TR-T88-7 equivalent:** the mutant reads roles for `accountUuid.trim()` instead of `target`, but the `.then` closure holds the submitting render's `accountUuid`, which is the target. No source mutant of this shape reaches the intended case.

### 6.3 Independent run: 21 / 24 regressions killed

The independent run reports 24 regressions, of which 21 were killed. The three surviving rows are:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T88-7 | own | SURVIVED | **Equivalent**: the mutant reads roles for `accountUuid.trim()` instead of `target`, but the `.then` closure holds the submitting render's `accountUuid`, which is the target. No observable change. |
| TR-T88-18 | survivor | SURVIVED | **Predicted survivor**: a 401 roles read shows the failed line; no case drives a 401. |
| TR-T88-19 | survivor | SURVIVED | **Predicted survivor**: `submit()` not clearing roles is equivalent by construction because the 200 that shows the next account sets Loading in the same batch. |

Excluding the two predicted survivors and the one equivalent row, **all 21 killable regressions are killed**. The canary was killed and no rows were broken. The single harness disagreement is explained by the equivalent row.

### 6.4 Canary is live

TR-T88-1 removes the `loadRoles(target)` call. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 7 · Conclusion

T88's implementation cleanly adds the Roles row to ADMIN's lookup without affecting COMPLIANCE. The separate `rolesGeneration` counter is the key design decision: it lets actions run without discarding in-flight roles, while new lookups correctly supersede. The named suite is comprehensive and the whole suite remains green at 2970 / 2970.

**Recommended verdict: accept the implementation. The predicted survivors and equivalent row are documented and harmless.**

---

| | |
|---|---|
| **Named suite** | 24 / 24 |
| **Whole suite** | 2970 / 2970 |
| **Harness (independent run)** | 21 / 24 regressions killed, canary killed, 2 predicted survivors, 1 equivalent row, 0 broken |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
