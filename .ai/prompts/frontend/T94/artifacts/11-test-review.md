<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T94 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T94 — `listRoles` (`tasks.md:166`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_listRoles_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3148 / 3148 passed**, 78 files |

The whole-suite count remains **3148 / 3148**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_listRoles_matchesRoleMatrix.test.tsx`:

- **28 vitest tests** across **6 ACs**.
- **28 mutation-harness rows**: 1 canary, 26 killable, 1 predicted equivalent survivor.
- Phase 7/8 harness result: **26 / 27 killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN: `GET /admin/roles` once on arrival; COMPLIANCE sends nothing and sees nothing | 2 | Strong. Asserts exactly one GET for ADMIN and none for COMPLIANCE; list label distinct from per-account Roles row. |
| AC2 | 200: `EntryList` "Roles", one entry per role, Description or "None", sorted by name | 5 | Strong. Code-unit sort pinned with mixed case; description variations covered; padded names marked; empty list handled. |
| AC3 | Loading line; 403/500/transport/invalid body → could-not-load; 401 renders nothing | 8 | Strong. Loading-to-loaded transition; every failure mode tested including 202 and 500-with-array edge cases; 401 delegates to session boundary. |
| AC4 | After 201, list re-read; stale read ignored | 4 | Strong. Re-read counts per create outcome (201/400/500/transport → 2 reads; 409/403 → 1); list stays during re-read; generation prevents stale overwrite. |
| AC5 | Names and descriptions are text; no markup rendered | 1 | Strong. HTML tags in both name and description rendered literally. |
| AC6 | Census; T56; `tasks.md`; no key leaks | 2 | Strong. No `admin.` key names in rendered copy across loaded/empty/failed states; `tasks.md` entry asserted. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| The sort case passes on the server's order | Input is deliberately unsorted; rows 3 (no sort) and 4 (case-insensitive) each killed. |
| "Stays during a re-read" passes because no re-read happened | Asserts **2** reads first. |
| "Older read ignored" passes because the older read never landed | Releases the older read AFTER the newer one shows, then re-asserts; row 10. |
| "None" for a non-string description passes because it is dropped as a whole | The entry is asserted present with its name; row 9 shows a raw `5` and is killed. |
| The routed older suites stop measuring their own calls | The router answers only `GET /admin/roles`; every other request still reaches `mockFetch` and throws if unexpected; older suites pass unedited. |
| COMPLIANCE "no list" over a screen that cannot show it | Asserts COMPLIANCE's own form rendered first; row 2. |

## 5 · Quality observations

### Strengths

1. **Stale-read test is deterministic.** It holds the first read, lets the create-triggered re-read land, then releases the older read and asserts the newer data remains. This directly exercises the `listGeneration` ref.
2. **Sort order is pinned with mixed-case input.** The test uses `b`, `ADMIN`, `a`, `USER`, `B` and expects `ADMIN, B, USER, a, b`, which is unambiguous code-unit order.
3. **202 and 500-with-array cases.** These are subtle: openapi-fetch puts non-200 bodies in `error`, so a 500 with an array is not read; a 202 with an array is. The suite covers both, ensuring `readRoles` is only invoked for 200.
4. **Padded-name key value is pinned.** `admin.roleNamePadded` is asserted to be exactly "“{{roleName}}” (with spaces before or after it)", preventing the Phase 7 vacuity where the expectation tracked the key.
5. **401 handled at boundary, not component.** The test correctly asserts the sign-in screen and session-ended line rather than the component's failed state, because the boundary replaces the screen.
6. **COMPLIANCE isolation is strong.** Asserts no request, no list, no loading line, and COMPLIANCE's own form rendered.

### Minor notes (no action required)

1. The 401 case is not killed by a production mutant because the boundary owns it. It is covered by the suite and by T41's boundary tests.
2. The single equivalent harness survivor (TR-T94-11) is a genuine equivalent and is kept to catch future divergence.

## 6 · Conclusion

T94's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivor is a genuine equivalent; and the whole suite remains at **3148 / 3148**.

**Recommended verdict: approve the tests for T94.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3148 / 3148 |
| **Harness** | 26 / 27 killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
