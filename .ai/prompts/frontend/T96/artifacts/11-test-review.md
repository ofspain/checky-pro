<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T96 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T96 — `listRoleTemplates` (`tasks.md:168`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx` | **33 / 33 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3222 / 3222 passed**, 80 files |

The whole-suite count remains **3222 / 3222**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_listRoleTemplates_matchesRoleMatrix.test.tsx`:

- **33 vitest tests** across **6 ACs**.
- **37 mutation-harness rows**: 1 canary, 35 killable, 1 predicted equivalent survivor.
- Phase 7/8 harness result: **35 / 36 killed**, canary killed, 0 broken, 1 attribution disagreement (TR-T96-33, still killed but by inherited tests).

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN: `GET /admin/role-templates` once on arrival; COMPLIANCE no read, no list | 2 | Strong. Asserts exactly one GET for ADMIN and none for COMPLIANCE; list label distinct from role list. |
| AC2 | One entry per template, sorted by name; Description or "None"; Roles sorted and joined | 6 | Strong. Template sort pinned with mixed case; role sort pinned; description coercion; empty `roleNames` shows "None"; padded names marked; empty list shows "No templates." and create form remains. |
| AC3 | Loading line; could-not-load for failures; 401 boundary | 9 | Strong. Loading-to-loaded transition; ten distinct failure shapes tested (403, 500, transport, 202, non-array, null element, missing name, missing roleNames, non-array roleNames, non-string roleNames); 401 delegates to boundary. |
| AC4 | Re-read after 201/failed; not after 409/404/403; stale read ignored | 4 | Strong. Re-read counts per outcome; list stays during re-read; generation prevents stale overwrite. |
| AC5 | Names, descriptions and roles render as text | 1 | Strong. Markup in name, description, and role rendered literally. |
| AC6 | No key leaks; census; T56; older suites routing; `tasks.md` | 2 | Strong. No `admin.` key names across loaded/empty/loading/failed states; `tasks.md` record asserted. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| The order cases pass because the input arrives ordered | Templates `b, USER, a, B, ADMIN` and roles `t, USER, T, ADMIN`, both unsorted and mixed case; rows 3-6 each killed. |
| "`[]` roles accepted" passes because the read failed elsewhere | Asserts the entry (`T`, `d`, None); row 13 (refuse `[]`) killed. |
| The failure table measures one branch ten times | It has ten distinct shapes; rows 7-12 and 19 each kill their own shape. |
| "Stays during a re-read" passes because no re-read happened | Asserts **2** template reads first; row 23. |
| "Older read ignored" passes because the older read never landed | Releases it after the newer one shows; row 16. |
| The routed suites stop measuring their own calls | The router answers only the two catalogue GETs; everything else still reaches `mockFetch`. |
| T95's suite now serving the read hides a T95 regression | T95's cases read the template form, region and POST; none reads the template list, so `[]` changes nothing they assert. |

## 5 · Quality observations

### Strengths

1. **Two-level sorting is pinned.** Both template order and role order within a template are tested with mixed-case, unsorted input, eliminating code-unit vs case-insensitive ambiguity.
2. **`roleNames: []` handling is explicit.** The suite asserts that a template with an empty `roleNames` array renders as an entry with "None" for roles, rather than failing the whole read.
3. **Ten distinct invalid-body shapes.** The failure table covers every validation branch in `readTemplates()`: non-array top-level, null element, non-string name, missing roleNames, non-array roleNames, non-string role, plus 202/403/500/transport.
4. **202 with array body case.** Like T94, this catches the subtle openapi-fetch behaviour where only 2xx responses put bodies in `data`.
5. **Stale-read test is deterministic.** It holds the first read, triggers a re-read via create failure, releases the older read, and asserts the newer data remains.
6. **Cross-suite routing is sound.** T95's suite serves `GET /admin/role-templates` as `[]`, and T95's existing assertions do not inspect the template list, so no T95 regression is hidden.
7. **No key leaks across all list states.** The catch-all iterates over loaded, empty, loading, and failed states.

### Minor notes (no action required)

1. The 401 case is not killed by a production mutant because the boundary owns it; it is covered by the suite and by T41's boundary tests.
2. The single equivalent harness survivor (TR-T96-17) is a genuine equivalent.
3. The attribution disagreement on TR-T96-33 does not indicate a defect: the mutant is dead, just killed by a test outside T96's files.

## 6 · Conclusion

T96's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivor is a genuine equivalent; and the whole suite remains at **3222 / 3222**.

**Recommended verdict: approve the tests for T96.**

---

| | |
|---|---|
| **Named suite** | 33 / 33 |
| **Whole suite** | 3222 / 3222 |
| **Harness** | 35 / 36 killed, 1 equivalent survivor, 0 broken, 1 attribution disagreement |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
