<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T93 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T93 — `createRole` (`tasks.md:165`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_createRole_matchesRoleMatrix.test.tsx` | **31 / 31 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3120 / 3120 passed**, 77 files |
| `python3 -I .ai/prompts/frontend/T93/artifacts/07-mutation-harness.py` | **32 / 33 killed**, canary killed, **1 predicted equivalent survivor**, 0 broken, 0 disagreements |

The whole-suite count is **3120 / 3120**, up by 31 tests from the T92 baseline of 3089, which matches the new T93 suite exactly.

## 2 · What the implementation does

### 2.1 New file: `roleName.ts`

- Extracts `isSendableRoleName` from `AccountLookup.tsx` into a leaf module that imports nothing.
- `AccountLookup.tsx` now imports it from `./roleName` instead of defining it locally.
- This allows `RoleCatalogue.tsx` to share the same sendability rule without creating a cycle.

### 2.2 New file: `RoleCatalogue.tsx`

- A new component rendered by `AdminScreen.tsx` for ADMIN only, below `AccountLookup`.
- Has its own local state: `roleName`, `description`, `nameRefused`, `descriptionRefused`, `pending`, `busy`, `outcome`.
- Has its own `inFlight` ref, independent of the lookup's `actionInFlight` in `AccountLookup.tsx`.
- `openStep()` trims both fields, validates name with `isSendableRoleName`, validates description length ≤ 255 UTF-16 units, and snapshots both if valid.
- `confirm()` sends a literal streamed `POST '/admin/roles'` with body `{ name }` or `{ name, description }`.
- Maps 201 → success (clears both fields), 401 → null (session boundary), 409 → conflict, 403 → forbidden, other → failed.
- On non-success, fields are kept for retry.
- Focus management: step opens with focus on Cancel; outcome line receives focus; Cancel returns focus to Create role button.

### 2.3 `AdminScreen.tsx`

- Renders `<RoleCatalogue />` after `<AccountLookup />` for ADMIN only.
- COMPLIANCE continues to see only `ComplianceAccountActions`.

### 2.4 Catalogue additions

- New keys: `admin.createRoleIntro`, `admin.createRoleNameLabel`, `admin.createRoleDescriptionLabel`, `admin.createRoleAction`, `admin.createRoleConfirmMessage`, `admin.createRoleCancelAction`, `admin.createRoleConfirmAction`, `admin.createRoleSubmitting`, `admin.createRoleSucceededMessage`, `admin.createRoleConflictMessage`, `admin.createRoleForbiddenMessage`, `admin.createRoleFailedMessage`, `admin.createRoleNameRefused`, `admin.createRoleDescriptionRefused`.
- The confirmation message ends with "This cannot be undone." to reflect the measured absence of a role-deletion endpoint.

### 2.5 Census and pin updates

- Client census updated with POST `/admin/roles` non-reader row for `RoleCatalogue.tsx`.
- T56 pin updated with POST `/admin/roles`.
- `<Form>` allowlist updated for the new form in `RoleCatalogue.tsx`.
- Key-set pin updated with the new admin catalogue keys.

## 3 · Test manifest

The named suite contains **31 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN sees section, both fields, and Create role without lookup; COMPLIANCE sees nothing; catalogue name field is distinct from lookup's role field. |
| AC2 | 4 | Step names role and warns it cannot be undone; focus on Cancel; snapshot includes both name and description; blank description omitted; Cancel returns focus; Enter in either field opens step. |
| AC3 | 1 | 201 shows created line in catalogue region, focused, both fields cleared. |
| AC4 | 5 | 409, 403, 400, 500, transport each show their line, keep fields, no server text. |
| AC5 | 5 | Name refusals (empty/blank/slash/backslash/percent/semicolon/dot/dots/65 chars); description over 255 UTF-16 units; both refused at once; correct `aria-invalid` targeting. |
| AC6 | 5 | Own in-flight guard blocks second create; lookup actions do not block create and vice versa; no key leaks; `tasks.md` record asserted. |

## 4 · Notable implementation strengths

### 4.1 `roleName.ts` is a clean leaf-module extraction

Moving the sendability check to its own module avoids a dependency cycle and lets both `AccountLookup` and `RoleCatalogue` share the rule. The extraction did not break any existing tests.

### 4.2 Independent in-flight guard

`RoleCatalogue` uses its own `inFlight` ref, so a long-running role creation does not block account lookup actions and vice versa. The tests explicitly assert both directions of independence.

### 4.3 Two status regions on ADMIN's screen

The test correctly identifies that ADMIN now has two live regions (lookup and catalogue) and asserts outcomes appear in the catalogue region.

### 4.4 Description counted in UTF-16 units

The implementation matches `.length` semantics and is tested with 127 emoji (254 UTF-16 units pass, 128 fail).

### 4.5 Step message warns about irreversibility

The confirmation copy ends with "This cannot be undone.", reflecting the measured absence of a delete endpoint. The test pins this suffix.

## 5 · Deviations from the frozen brief

None observed. The design challenge's concerns about contract mismatch, description validation, and census updates were all addressed.

## 6 · Harness review

### 6.1 Phase 7 reports 29 / 29 killable regressions killed

The harness covers:

- **Availability (TR-T93-1 to -3):** Create role offered nowhere, COMPLIANCE gets section, no role-catalogue for ADMIN.
- **Step/snapshot (TR-T93-4 to -8, -15):** no step opens, wrong snapshot, blank description sent, description not snapshotted, no cancel, no focus return, step names no role.
- **Dispatch/path/body (TR-T93-9 to -11):** wrong method, wrong path, body not trimmed.
- **Outcomes (TR-T93-12 to -14, -16 to -19):** 201 not success, wrong success line, 409 wrong line, 403 wrong line, 400/500/transport wrong line, failed line is created line.
- **Refusals (TR-T93-20 to -26):** name refusal line wrong, description refusal line wrong, both refused at once, name check skipped, description check skipped, sendable name refused, 64-char name refused.
- **Guard/independence (TR-T93-27 to -30):** in-flight guard ignored, second action not blocked, lookup blocks create, create blocks lookup.
- **Pass 2 (TR-T93-32 to -34):** intro line missing, `onSubmit` does nothing, failed line is created line.
- **Predicted equivalent (TR-T93-31):** Cancel uses Assign role's cancel key.

### 6.2 Equivalent survivor

- **TR-T93-31:** Cancel uses Assign role's key. Equivalent because both keys carry the word "Cancel".

### 6.3 Independent run result

- **32 / 33 regressions killed** (including the canary TR-T93-1).
- **1 predicted equivalent survivor**: TR-T93-31 swaps the Cancel key for Assign role's cancel key. Both keys carry the word "Cancel", so no observable change.
- **0 broken mutants**.
- **0 expectation disagreements**.

This matches the Phase 7 report exactly.

## 7 · Conclusion

T93's implementation introduces a new admin surface cleanly. The `roleName.ts` extraction is a good architectural decision, the independent guard is correct, and the test suite covers every AC including the independence cases that cannot be targeted by mutants. The whole suite remains green at 3120 / 3120.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 31 / 31 |
| **Whole suite** | 3120 / 3120 |
| **Harness (independent run)** | 32 / 33 killed, canary killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
