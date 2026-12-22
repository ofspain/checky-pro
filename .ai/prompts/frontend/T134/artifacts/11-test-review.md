<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T134 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T134 — OIDC round trip (`tasks.md:246`; L1) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (frontend unit suites) | **4041 / 4041 passed**, 115 files |
| `pnpm e2e` against the local stack | **not run** in this review: the stack was not available at `localhost:5173` |
| Self-reported `pnpm e2e` (Phase 10) | **5 / 5 passed** |
| Hand-driven gate checks (Phase 10) | **5 / 5 failed when they should** |

## 2 · Test suite summary

The e2e suite is `frontend/e2e/oidcRoundTripEndToEnd.e2e.ts`:

- **5 Playwright tests** across **6 ACs** (AC1–AC3 combined in one test).
- The suite is a release gate, not part of the vitest mutation harness.
- Phase 10 reports **5 / 5 `pnpm e2e` passing**, plus 5 hand-driven checks that fail as expected.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Browser round trip completes against real auth service | 1 | Strong. Clicks sign-in, fills hosted login, lands on `/app/home` with heading visible. |
| AC2 | L1 holds on the wire (PKCE, state, nonce, redirect, no secret) | 1 | Strong. Asserts authorize query, token body, and ID token nonce against stored PKCE values. |
| AC3 | L3 holds after it (no token in storage, cookie, URL; PKCE items gone) | 1 | Strong. Checks values, not just key counts; asserts `document.cookie` empty. |
| AC4 | Allowlisted return target honored; off-list falls back to home | 2 | Very strong. Allowlisted case asserts target is stored router-relative, landed, and cleared; off-list case asserts target is never stored. |
| AC5 | MERCHANT with TOTP signs in with code | 1 | Strong. Generates fresh TOTP code and asserts MERCHANT role in access token. |
| AC6 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC3's "sign-in items are gone" covers `return_to` in a run that never set it | AC4's allowlisted case now asserts `return_to` is stored before leaving and gone after callback. |
| AC4's fallback passes whether or not the target was refused when stored | Off-list case asserts the target is never stored (L16). |
| AC3's three PKCE keys are misspelled | AC2 reads all three on the login page, non-null, and matches them to the wire. |
| AC5 passes whatever code is typed | Code is single-use and required; empty code is refused in backend integration tests; 00 §3 measured MERCHANT stuck without it. |

## 5 · Quality observations

### Strengths

1. **Real browser, real auth service.** No stubs; exercises the actual OIDC flow end to end.
2. **L1 verified on the wire.** Authorize query and token body are inspected directly.
3. **PKCE values matched to storage.** `state`, `nonce`, and `code_verifier` are read from `sessionStorage` on the login page and matched to the requests.
4. **No client secret.** Asserts token request has no `client_secret` and no `Authorization` header.
5. **L3 value-oriented check.** Asserts no stored value, readable cookie, or URL contains the access or ID token; the four sign-in keys are gone.
6. **Return target coverage is now vacuity-free.** Both allowlisted and off-list paths assert what is stored, not just where the user lands.
7. **MFA gate unblocked.** Backend `LoginPageFilter` adds the code field; the e2e test exercises it for a MERCHANT.
8. **Fresh TOTP code.** `freshCode` waits for the next window to avoid single-use collision with `dev-account`.
9. **Per-run accounts.** `bin/dev-account` creates fresh accounts; no credentials committed.
10. **Separate from unit tests.** `*.e2e.ts` naming and `pnpm e2e` keep it out of `pnpm test`.
11. **Backend integration tests.** `LoginPageFilterTest` and `SasLoginIntegrationTest` cover the new login page.

### Minor notes

1. The independent review could not re-run `pnpm e2e` because the local stack was not running.
2. Recovery codes are not explicitly tested at the browser level; the backend integration tests cover the field.
3. Renewal is out of scope (T33).

## 6 · Conclusion

T134's e2e suite is a thorough release gate. The Phase 10 additions close the vacuities around `return_to` storage, and the hand-driven checks confirm the gate fails when the stack behavior is broken. The frontend unit suite remains at **4041 / 4041** and TypeScript/oxlint are clean.

**Recommended verdict: approve the tests for T134.** Re-run `pnpm e2e` live when the stack is available to confirm the independent execution.

---

| | |
|---|---|
| **Named e2e suite (self-reported)** | 5 / 5 |
| **Whole unit suite** | 4041 / 4041 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
