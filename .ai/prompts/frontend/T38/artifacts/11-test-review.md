<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T38 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T38 — `signOutThenSignInRequiresCredentials` (`tasks.md:66`; R19) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (whole frontend unit suite) | **4093 / 4093 passed**, 116 files |
| Self-reported `pnpm e2e signOutThen` | **5 / 5 passed** |
| Self-reported whole `pnpm e2e` | **20 / 20 passed** |
| `pnpm e2e` in this review | **not run**: local stack was not available at `localhost:5173` |

## 2 · Test suite summary

- **Playwright e2e file:** `frontend/e2e/signOutThenSignInRequiresCredentials.e2e.ts` — **5 cases**.
- **Shared helper:** `frontend/e2e/support/signIn.ts`.
- **Frontend unit suite:** unchanged, 4093 / 4093.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | After sign-out, sign-in stops at `/login` password step | Main e2e case | Strong. Navigates as a person, asserts `/login` and password field, no `/app/callback` on the way. |
| AC2 | Sign-out uses `/connect/logout` with `id_token_hint` and allowlisted return | Main e2e case + CONTROL | Very strong. `endSessionProblems` pure check, exercised by seven planted request sets in the CONTROL. |
| AC3 | Without sign-out, second sign-in resumes silently | CONTROL case | Strong. Asserts no `/login`, sees `/app/callback`. |
| AC4 | After sign-out, direct `/oauth2/authorize` redirects to `/login` | AC4 case | Strong. Valid PKCE request via page context; control while signed in returns code. |
| AC5 | Password step works and lands home | Main e2e case | Strong. Signs in again and asserts `/app/home`. |
| AC6 | `tasks.md` record | Record case | Strong. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC2's three expects are exact, but no planted break reaches them while sign-out still works | Extracted `endSessionProblems(logouts, idToken)` as a pure function and added a CONTROL feeding it seven planted request sets (no request, two requests, missing hint, foreign hint, wrong return, wrong path). |
| AC1's "no `/app/callback` on the way" passes if nothing navigated | `waitForURL` before it requires `/login` or `/app/home`, and the path is then asserted to be `/login`. |
| AC3 passes vacuously | Asserts both no `/login` and that `GET /app/callback` was seen. |
| AC4's CONTROL uses another cookie jar | `page.request` shares the page's context, and the CONTROL is answered with a code, which only a held session gives. |

## 5 · Quality observations

### Strengths

1. **AC2 is now fully instrumented** through a pure function and a dedicated CONTROL, closing the unmeasured-clause gap.
2. **End-session request recorded, not awaited**, so failures surface at AC1's login assertion.
3. **AC3 proves causality**: the password step is caused by sign-out, not by the flow itself.
4. **AC4 uses valid PKCE** and compares redirect path only, preventing wrong-reason failures and code leaks.
5. **Shared `signIn` helper** avoids duplication with T134.
6. **Dedicated `signOut` account** avoids rate-limit interference.
7. **No production code changed**.
8. **Whole `pnpm e2e` suite passes** (self-reported 20/20), confirming the new file does not break T134/T135/T136.

### Minor notes

1. Independent `pnpm e2e` could not be run because the local stack was down.
2. AC2's live assertions were not individually observed failing in the self-review; the planted breaks failed earlier. The CONTROL now covers each clause deterministically.

## 6 · Conclusion

T38's e2e tests are a thorough browser-level gate for R19's same-browser sign-out behavior. The Phase 10 additions close the remaining AC2 coverage gap by making the end-session check a pure function with a planted-request CONTROL. The frontend unit suite remains at **4093 / 4093**, and TypeScript and oxlint are clean.

**Recommended verdict: approve the tests for T38.** Re-run `pnpm e2e` live when the stack is available to confirm independently.

---

| | |
|---|---|
| **T38 e2e suite (self-reported)** | 5 / 5 |
| **Whole `pnpm e2e` (self-reported)** | 20 / 20 |
| **Frontend unit suite** | 4093 / 4093 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
