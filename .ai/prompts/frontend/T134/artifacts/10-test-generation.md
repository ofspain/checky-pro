<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T134 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC3's "the sign-in items are gone" covers `return_to` in a run that never set it | **it did.** AC1 starts at the sign-in screen, so `return_to` is never written. **Added:** AC4's allowlisted case asserts it is stored before leaving (`/account`, router-relative) and gone after the callback |
| AC4's fallback passes whether or not the target was refused when stored | **it did.** The callback refuses it again, so the landing alone cannot tell. **Added:** the off-list case asserts it is never stored (L16) |
| AC3's three PKCE keys are misspelled, so "gone" is vacuous | no: AC2 reads all three on the login page, non-null, and matches them to the wire |
| AC5 passes whatever code is typed | no: the code is single-use and required for an enrolled account; the empty code is refused in `SasLoginIntegrationTest`, and 00 §3 measured the MERCHANT stuck without it |

My first expected value was `/app/account`, and it failed on the unchanged code: the stored target is router-relative. It was fixed
to the measured value.

## 2 · Hand check of the additions

| Planted | Result |
|---|---|
| `rememberReturnTarget` without its allowlist check | **the off-list case fails** at "L16: an off-list target is never stored"; everything else passes, so only this addition catches it |

Restored; `pnpm e2e` **5/5**. The tree is clean apart from the spec file.

## 3 · Totals

| | |
|---|---|
| `pnpm e2e` | **5/5** |
| Hand checks failing as they should | 5 (07 §2's four plants, and this one) |
| Auth suite | 801/801 |
| Frontend unit suite | 4041/4041 (no unit file changed) |
