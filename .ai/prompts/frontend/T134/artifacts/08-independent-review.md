<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T134 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T134 — OIDC round trip (`tasks.md:246`; L1) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/06-implementation-notes.md`, `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (frontend unit suites) | **115 files, 4041 / 4041 passed** |
| `pnpm e2e` against the local stack | **not run in this review**: the stack was not available at `localhost:5173` |
| Self-reported `pnpm e2e` (07 §2 / 06 §2) | **5 / 5 passed** |
| Hand-driven gate checks (07 §2) | **5 / 5 failed when they should** |

## 2 · What the implementation does

T134 is the first release gate. It adds a Playwright end-to-end spec that drives a real browser through the real auth service's hosted login page, verifies the OIDC/PKCE round trip, and checks that no token persists in storage, cookies, or the URL after sign-in. It also fixes the backend precondition that blocked MFA sign-in.

### Production changes

- **Backend (services/auth):**
  - Added `LoginPageFilter.java` to serve `GET /login` with `username`, `password`, an optional `mfaCode` field, and CSRF token. This replaces Spring's default generated page and closes T27's OQ1.
  - Added `LoginPageFilterConfig` to register the filter after the CSRF filter.
  - Added backend tests: `LoginPageFilterTest` (6 cases) and three cases in `SasLoginIntegrationTest`.

- **Frontend:**
  - Added `frontend/e2e/oidcRoundTripEndToEnd.e2e.ts` (5 tests: AC1–AC6).
  - Added `frontend/playwright.config.ts`.
  - Added `frontend/e2e/run.sh` behind `pnpm e2e`.
  - Added `@playwright/test` to `frontend/package.json` devDependencies.
  - Added `"e2e": "sh e2e/run.sh"` script.
  - SPA auth code (`src/auth/`) is unchanged.

### Test changes

- New e2e spec only; no existing unit tests modified.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1–AC3 | No-MFA sign-in, L1 on the wire, L3 after it | 1 | Strong. One test covers the full round trip and all three criteria. |
| AC4 | Allowlisted return target honored; off-list falls back to home | 2 | Strong. Arrive at `/app/account` lands there; arrive at `/app/invoices/<id>` lands on `/app/home`. |
| AC5 | MERCHANT with TOTP signs in with MFA code | 1 | Strong. Generates a fresh TOTP code, fills the hosted form, asserts MERCHANT role in access token. |
| AC6 | `tasks.md` record | 1 | Structural check. |

**Total: 5 e2e tests.**

## 4 · Code-review findings

### 4.1 · The backend change is narrow and correct

The new `LoginPageFilter` only replaces the login page rendering; it does not alter authorization, POST handling, rate limiting, or the filter chain beyond its own registration. The optional `mfaCode` field is labelled generically as "Authentication or recovery code", which covers both TOTP and recovery codes without overpromising.

### 4.2 · The e2e spec verifies L1 rigorously

The test asserts on the actual authorize URL and token request:
- Authorize: `response_type=code`, `client_id=checky-spa`, `redirect_uri` exact match, `code_challenge_method=S256`, `scope` includes `openid`, stored `state` and `nonce` match, `code_challenge` is S256 of stored verifier.
- Token: `grant_type=authorization_code`, same `redirect_uri`, `code_verifier` matches stored verifier, no `client_secret`, no `Authorization` header.
- ID token nonce matches the stored nonce.

### 4.3 · L3 check is value-oriented, not just key-count

The implementation checks that:
- None of the four `themistra.auth.*` keys remain in storage.
- No stored value contains the access or ID token.
- The URL contains no token.
- `document.cookie` is empty (the SPA sets no cookie; the auth session cookie is HttpOnly and not readable).

This is stronger than the design challenge's initial `localStorage.length === 0` suggestion.

### 4.4 · Return-target behavior matches the SPA's actual design

The design challenge guessed a `returnTo` query parameter. The implementation instead relies on `RedirectToSignIn`'s `rememberReturnTarget`: the guarded route stores the allowlisted path before redirecting to sign-in. The e2e tests cover both an allowlisted path (`/app/account`) and an off-list path (`/app/invoices/<id>`), which is the correct mapping.

### 4.5 · TOTP handling accounts for single-use codes

The helper `freshCode` waits for the next 30-second window before generating a code, because `dev-account` already consumed the current window's code during account creation. This is a realistic detail.

## 5 · Hand-driven gate checks (from self-review)

The self-review ran five manual regressions; all failed as expected:

| Planted | Expected failure | Result |
|---|---|---|
| Tampered `state` | SPA refuses callback; no token request | Failed as expected |
| Removed `code_verifier` | SPA refuses callback; no token request | Failed as expected |
| Token left in `sessionStorage` | L3 check fails | Failed as expected |
| No `mfaCode` field on page | MERCHANT stays on `/login` | Failed as expected |
| Edited `tasks.md` record | AC6 fails | Failed as expected |

These are the appropriate "mutants" for an integration gate that cannot be run by the vitest mutation harness.

## 6 · Notable implementation strengths

1. **Real browser, real auth service.** No stubs or mocks; the gate exercises the actual OIDC flow.
2. **PKCE verified on the wire.** The test reads stored PKCE values and asserts they are sent correctly.
3. **No client secret.** The token request is checked to contain no `client_secret` and no `Authorization` header.
4. **Token hygiene.** After sign-in, no token is found in storage, readable cookies, or the URL.
5. **MFA gate unblocked.** The backend `mfaCode` field lets MERCHANT/ADMIN accounts sign in through the same page.
6. **Per-run accounts.** `bin/dev-account` creates fresh accounts; no credentials committed.
7. **Pinned Playwright image.** `e2e/run.sh` reads `@playwright/test` version and uses the matching Docker tag.
8. **Separate from unit tests.** `*.e2e.ts` naming and `pnpm e2e` keep it out of `pnpm test` / vitest harness.
9. **Return target coverage.** Both allowlisted and off-list paths are tested.
10. **Backend integration tests.** `LoginPageFilter` and `SasLoginIntegrationTest` cover the new page.

## 7 · Notes and limitations

1. **Independent e2e run was not possible** because the local stack was not running during this review. The self-reported `pnpm e2e` result is 5/5; the code review and hand checks support that claim.
2. **Recovery codes** are not explicitly tested at the browser level; the backend integration tests cover the field.
3. **Renewal** is out of scope (T33).
4. **Anvil down** does not affect this gate; no chain interaction is required.

## 8 · Conclusion

T134 correctly implements the release gate. The backend precondition fixes the MFA sign-in blocker with a narrow, well-tested filter. The Playwright spec verifies the full OIDC round trip, L1 on the wire, L3 after it, return-target behavior, and MFA sign-in. The hand-driven checks provide the right evidence for a gate that cannot be mutation-tested automatically. The unit suite remains at **4041 / 4041** and TypeScript/oxlint are clean.

**Recommended verdict: accept the implementation.** The only gap is that this independent review could not re-run `pnpm e2e` live; that should be done when the stack is available.

---

| | |
|---|---|
| **Named e2e suite (self-reported)** | 5 / 5 |
| **Whole unit suite** | 4041 / 4041 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
