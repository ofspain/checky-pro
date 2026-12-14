<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T95 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T95 — `createRoleTemplate` (`tasks.md:167`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_createRoleTemplate_matchesRoleMatrix.test.tsx` | **41 / 41 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3189 / 3189 passed**, 79 files |

The whole-suite count remains **3189 / 3189**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_createRoleTemplate_matchesRoleMatrix.test.tsx`:

- **41 vitest tests** across **7 ACs**.
- **43 mutation-harness rows**: 1 canary, 40 killable, 2 predicted equivalent survivors.
- Phase 7/8 harness result: **40 / 42 killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN: section with fields and one unchecked checkbox per role; COMPLIANCE none | 4 | Strong. Asserts section, fields, boxes in list order, none checked; COMPLIANCE sees nothing; padded/markup names handled as text. |
| AC2 | Snapshot name/description/checked roles; step naming template, roles, and cannot-be-undone; Confirm sends POST | 5 | Strong. Step lists checked roles sorted, focus on Cancel, body with trimmed name and sorted roleNames, description trimmed, snapshot isolated from edits, Cancel returns focus. |
| AC3 | 201 → created line; fields and checks cleared | 1 | Strong. Line in template region, focused, fields/checks cleared, no role re-read. |
| AC4 | 409/403/400/500/transport failed; 404 → not-found + re-read; fields kept | 7 | Strong. Every outcome mapped; 404 re-reads roles and keeps checks on surviving roles; 401 boundary; in-flight guard; independence from role create. |
| AC5 | Refused locally: name as T93, description over 255, no role checked | 7 | Strong. All name refusal cases, description boundary, no-role refusal, check-then-uncheck, refusal clears prior outcome, all three at once. |
| AC6 | No checkboxes while loading/failed; line says roles must load first; own guard | 4 | Strong. Waiting line while loading, no boxes, refused; failed list shows waiting line; empty roles shows distinct line; new role joins unchecked while existing checks persist. |
| AC7 | Census; `tasks.md`; no key leaks | 2 | Strong. No `admin.` key names across loaded/loading/failed/empty/step/outcome states; `tasks.md` record asserted. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| The order case passes because the list arrives ordered | Input is `b, USER, ADMIN, a, B`; boxes are pinned to `ADMIN, B, USER, a, b`. |
| "Body sorted" passes because roles were checked in order | Checked `USER, ADMIN` and sent `ADMIN, USER`; row 3. |
| "Everything kept" passes on a component that re-rendered empty | Reads field values and checked labels; row 33 kills six such cases. |
| The 404 re-read is counted as the arrival read | Asserts **2** reads and that boxes changed to the second answer. |
| The template region is the role catalogue's | `templateRegion` asserts exactly three regions and takes the third; independence case asserts the line is NOT in the second. |
| Reverse direction (template in flight blocking role create) | Not added because the guards are separate refs; FU-T39-1's scan refuses module-scope sharing. |

## 5 · Quality observations

### Strengths

1. **Checkbox multi-select is well-tested.** Toggle, check-then-uncheck, no-role refusal, and persistence across role-list updates are all covered.
2. **Snapshot isolation is strong.** The test edits fields and checkboxes after opening the step and asserts the sent body still matches the snapshot.
3. **Three-region isolation is maintained.** The test asserts exactly three live regions on ADMIN's screen and reads the third for template outcomes.
4. **404 re-read is deterministic.** It asserts two role reads, that the box labels changed, and that a subsequent create sends only still-listed roles.
5. **Independent guards are covered.** A role creation in flight does not block template creation, and the outcome stays in the template region only.
6. **Loading/failed/empty role-list states are distinct.** Each has its own line, its own box behaviour, and its own refusal path.
7. **No key leaks across all states.** The catch-all iterates over loaded, loading, failed, empty, step, and outcome states.

### Minor notes (no action required)

1. Markup in role names is unreachable through the design-system primitives, which is a feature, not a gap. The suite still tests that markup in a label renders as text.
2. The 401 case is owned by the session boundary and is covered by T41's tests.
3. The two equivalent harness survivors (TR-T95-4 and TR-T95-19) are genuine equivalents and are kept to catch future divergence.

## 6 · Conclusion

T95's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivors are genuine equivalents; and the whole suite remains at **3189 / 3189**.

**Recommended verdict: approve the tests for T95.**

---

| | |
|---|---|
| **Named suite** | 41 / 41 |
| **Whole suite** | 3189 / 3189 |
| **Harness** | 40 / 42 killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
