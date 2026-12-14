<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T91 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T91 — `assignRoleTemplate` (`tasks.md:163`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_assignRoleTemplate_matchesRoleMatrix.test.tsx` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3061 / 3061 passed**, 75 files |

The whole-suite count remains **3061 / 3061**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_assignRoleTemplate_matchesRoleMatrix.test.tsx`:

- **28 vitest tests** across **6 ACs**.
- **30 mutation-harness rows**: 1 canary, 27 killable, 2 predicted equivalent survivors.
- Phase 7/8 harness result: **27 / 29 killed**, canary killed, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN: second "Template name" field and "Assign template" on every state but DELETED; COMPLIANCE none | 3 | Strong. Asserts field+button on ACTIVE/LOCKED/SUSPENDED/PENDING_VERIFICATION, absence on DELETED, and COMPLIANCE has no lookup/field/button/requests. |
| AC2 | Snapshot at Assign template; step names template and account; Confirm sends `POST …/role-templates/{name}`; Cancel returns focus to its button; Enter in template field is Assign template | 3 | Strong. Tests role-field pre-fill to kill the "only one field" vacuity, snapshot isolation, path and body, focus return, Enter mapping for both fields. |
| AC3 | 204 → a line true under idempotence; Roles row re-read | 2 | Strong. Success and 409 copy are pinned by value; account is kept; row re-read is asserted via request count. |
| AC4 | 404 no such template; 409 MFA needed, nothing granted; 403; other/transport → may-not-have, re-read | 5 | Strong. Every status mapped to its own line; 409 asserts the "Nothing was assigned" atomicity clause; transport/500 covered. |
| AC5 | T89's refusals, on the template field, with their own line | 3 | Strong. Empty, backslash, semicolon, dot, 65-char cases; asserts `aria-invalid` on template field before role field; role refusal does not mark template field; sendable template clears own refusal. |
| AC6 | One in flight with every action; lookup supersedes and clears both fields; census; `tasks.md` | 5 | Strong. Mutual guard with Assign role and Remove role; both fields pre-filled before supersession; refusal cleared; no key-name leaks; `tasks.md` entry asserted. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| "From the TEMPLATE field" passes because only one field held text | Role field pre-filled with a different name; row 6 killed by it. |
| "Only the template field marked" passes because neither field is ever marked | Asserts `aria-invalid` **true** on template field before **false** on role field; row 10. |
| "Role refusal leaves the template field" passes because no refusal happened | The role refusal is redirected by row 8; killed. |
| "Clears its own refusal" second clause unmeasured | Found in Phase 7; row 30 kills it. |
| "Supersession clears both fields" over empty fields | Both fields pre-filled before second lookup; row 17. |
| AC4 409 re-read count | Asserts 1 read after a lookup that read once; a re-read would make 2. |
| "No key leaks" with nothing rendered | Asserted after refusal, step, and 409 line; each state is reached. |

## 5 · Quality observations

### Strengths

1. **Distinct namespace handling.** Role and template fields have separate state, separate refusal flags, and separate refusal catalogue keys. The tests prove cross-contamination is impossible.
2. **Focus and keyboard coverage.** Enter in each field opens the correct step; Cancel returns focus to the correct button.
3. **Atomic 409 assertion.** The test pins both the success line and the conflict line ending with "Nothing was assigned.", reflecting measured backend atomicity.
4. **Mutual in-flight guard.** The guard is asserted bidirectionally: Assign template blocks Assign role/Remove role, and vice versa.
5. **Census discipline.** Client census, T56 path pin, key-set pin, and `<Form>` allowlist were all updated in the implementation phase and remain green.

### Minor notes (no action required)

1. The 409 line is long. A future a11y audit could verify it is announced in full, but the current test asserts it is rendered in the status region.
2. Template name encoding is asserted via the T56 pin and the suite's own path assertion, so coverage is solid.

## 6 · Conclusion

T91's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the two predicted survivors are genuine equivalents; and the whole suite remains at **3061 / 3061**.

**Recommended verdict: approve the tests for T91.**

---

| | |
|---|---|
| **Named suite** | 28 / 28 |
| **Whole suite** | 3061 / 3061 |
| **Harness** | 27 / 29 killed, 2 equivalent survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
