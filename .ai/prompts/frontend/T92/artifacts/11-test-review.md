<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T92 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T92 — `removeRoleTemplate` (`tasks.md:164`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_removeRoleTemplate_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3089 / 3089 passed**, 76 files |

The whole-suite count remains **3089 / 3089**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_removeRoleTemplate_matchesRoleMatrix.test.tsx`:

- **28 vitest tests** across **6 ACs**.
- **27 mutation-harness rows**: 1 canary, 23 killable, 3 predicted equivalent survivors.
- Phase 7/8 harness result: **23 / 26 killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN: "Remove template" beside Assign template on the template field, every state but DELETED, its own gate; COMPLIANCE none | 3 | Strong. Asserts Remove template beside Assign template on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION; absence on DELETED; COMPLIANCE has no lookup/field/button/requests. |
| AC2 | Snapshot from the TEMPLATE field; its own step; Confirm sends `DELETE …/role-templates/{name}`; Cancel returns focus to Remove template; Enter in template field stays Assign template | 4 | Strong. Tests snapshot freshness after cancelled Assign step; Cancel focus return; Enter mapping; Remove replaces open Assign step and sends DELETE. |
| AC3 | 204 → a line true when a role also held another way survives; account kept; Roles re-read | 3 | Strong. Success line announced and focused; account stays; role held directly survives and re-read row shows it; step/success copy pinned. |
| AC4 | 404 no such template; 403; 500/transport → may-still-hold, re-read | 5 | Strong. Every status mapped to its own line; re-read count asserted (only 500/transport re-read); 409 mapped to failed line defensively. |
| AC5 | T91's refusals with the template line | 3 | Strong. Empty/slash/percent/dots/65-chars refused with template line; template field marked; sendable value trimmed and encoded. |
| AC6 | One in flight with every action; lookup supersedes; census; `tasks.md` | 5 | Strong. Mutual guard with Assign role and Assign template; supersession clears template field and prevents late line; exact reads list asserted; no key leaks; `tasks.md` entry asserted. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| AC5 refusals pass because Remove template opens nothing for anything | Found in Phase 7; row 26 now kills all five refusal cases. |
| Supersession passes because A's request never landed | Found in Phase 7; row 27 kills it. The case also asserts the exact reads list: A once, B once. |
| "Field as it is now" passes because OLDNAME never showed | The case asserts OLDNAME's Assign template step is open before Cancel. |
| "Enter is Assign, never Remove" passes because no step opened | Asserts Assign template's message present; row 7. |
| "Replaces an open Assign template step" passes because none was open | The Remove step's presence and Assign's absence are asserted, and Confirm sends a DELETE, not a POST (row 9). |
| "Held directly survives" asserts what the handler built | Asserts 2 reads, so the row shows the SECOND answer. |
| The guard case passes because Remove template never works | After the Assign role 204, Remove template opens and sends (the DELETE is in the requests list). |

## 5 · Quality observations

### Strengths

1. **Symmetric but distinct template actions.** Remove template reuses the field and refusal machinery but has its own step, button, gate, and copy. The tests prove the two actions do not leak into each other.
2. **Enter mapping is explicit.** Even with two template buttons, Enter in the field still opens Assign template, and a dedicated test (plus harness row 7) prevents regression.
3. **Step copy reflects measured backend semantics.** The step message explains that roles held directly or through another template survive, avoiding a misleading "all gone" implication.
4. **Re-read discipline is precise.** The 204 re-reads roles; 404/403/409 do not; 500/transport do. Request counts pin this.
5. **Focus management is covered.** Cancel returns focus specifically to the Remove template button, and the outcome line receives focus after completion.
6. **Census and pins are maintained.** Client census, T56 pin, and key-set pin were all updated and remain green.

### Minor notes (no action required)

1. The 409 mapping is defensive and untested against a real backend response. This is recorded in the brief and is acceptable because the contract does not document 409 for this endpoint.
2. The three equivalent harness survivors are gate/copy equivalents kept to catch future divergence.

## 6 · Conclusion

T92's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the three predicted survivors are genuine equivalents; and the whole suite remains at **3089 / 3089**.

**Recommended verdict: approve the tests for T92.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3089 / 3089 |
| **Harness** | 23 / 26 killed, 3 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
